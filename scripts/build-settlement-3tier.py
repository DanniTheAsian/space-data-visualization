#!/usr/bin/env python3
"""Three-category settlement classification (rural / suburban / urban) per sighting.

Experimental variant of the PR 1 pipeline
(space-data-satellite-prototype/sighting-context-settlement/build-settlement.py).
Source: GHS-SMOD R2023A (European Commission JRC, Degree of Urbanisation),
10 epochs 1975-2020, EPSG:4326, 30 arcsec, read offline with rasterio.
Official class definitions: GHSL Data Package 2023, pp. 50-52,
doi:10.2760/098587.

Unchanged from PR 1:
  - epoch = nearest GHS-SMOD epoch <= observation year; pre-1975 -> unknown
  - a 5x5 pixel window (~4-5 km) around the reported coordinate

Changed (see scripts/SETTLEMENT-3TIER.md):
  - grouping: 11/12/13 -> rural, 21 -> suburban, 22/23/30 -> urban
  - water (10) is excluded from the window before counting (as JRC itself does,
    Data Package footnote 31); a window with no land pixels -> 'water'
  - plurality rule, no 'mixed' category: the most common category among land
    pixels wins. Ties go to the tied category with a pixel closest to the
    window centre (Chebyshev distance), then urban > suburban > rural.
  - dominantFraction, landFraction and tie are kept per record so the
    uncertainty stays visible in the data.

Output: public/data/sighting-context/settlement3/{year}.json + manifest.json

Usage (rasterio is in ../space-data-starlink-venv):
  python scripts/build-settlement-3tier.py --raster-dir <path to ghs-smod/>
"""
from __future__ import annotations

import argparse
import json
import tempfile
from pathlib import Path

EPOCHS = [1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020]
EARLIEST_EPOCH = EPOCHS[0]
WINDOW_PX = 5
WATER_CODE = 10

RAW_LABELS = {
    10: 'water',
    11: 'rural_very_low_density', 12: 'rural_low_density', 13: 'rural_cluster',
    21: 'suburban_peri_urban', 22: 'semi_dense_urban_cluster', 23: 'dense_urban_cluster',
    30: 'urban_centre',
}
TIER_OF_CODE = {11: 'rural', 12: 'rural', 13: 'rural', 21: 'suburban', 22: 'urban', 23: 'urban', 30: 'urban'}
TIE_ORDER = ['urban', 'suburban', 'rural']  # last-resort tie-break only


def nearest_epoch(year: int):
    eligible = [e for e in EPOCHS if e <= year]
    return max(eligible) if eligible else None


class SettlementCache:
    """On-disk cache keyed by (rounded lat, rounded lng, epoch). Kept separate
    from PR 1's cache, whose results come from the 5-category rule."""

    def __init__(self, path: Path):
        self.path = path
        self._data = {}
        if path.is_file():
            try:
                self._data = json.loads(path.read_text(encoding='utf-8'))
            except (ValueError, OSError):
                self._data = {}

    @staticmethod
    def _key(lat: float, lng: float, epoch: int) -> str:
        return f'{round(lat, 2)}:{round(lng, 2)}:{epoch}'

    def get(self, lat, lng, epoch):
        return self._data.get(self._key(lat, lng, epoch))

    def put(self, lat, lng, epoch, result):
        self._data[self._key(lat, lng, epoch)] = result

    def save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps(self._data, separators=(',', ':')), encoding='utf-8')


def classify_pixels(data, centre_row: int, centre_col: int, nodata):
    """Classify a window (2-D array of raw GHS-SMOD codes).

    centre_row/centre_col: the reported coordinate's position inside `data`.
    Returns None when the window holds no valid pixels at all, else a dict.
    """
    valid_cells = []  # (code, chebyshev distance to centre)
    for r in range(data.shape[0]):
        for c in range(data.shape[1]):
            code = int(data[r, c])
            if nodata is not None and code == int(nodata):
                continue
            if code != WATER_CODE and code not in TIER_OF_CODE:
                continue  # unknown code: neither land nor water
            valid_cells.append((code, max(abs(r - centre_row), abs(c - centre_col))))
    if not valid_cells:
        return None

    land = [(code, dist) for code, dist in valid_cells if code != WATER_CODE]
    land_fraction = len(land) / len(valid_cells)
    if not land:
        return {'raw': WATER_CODE, 'simplified': 'water', 'dominantFraction': 1.0,
                'landFraction': 0.0, 'tie': False}

    counts, nearest = {}, {}
    raw_counts = {}
    for code, dist in land:
        tier = TIER_OF_CODE[code]
        counts[tier] = counts.get(tier, 0) + 1
        nearest[tier] = min(nearest.get(tier, 99), dist)
        raw_counts[code] = raw_counts.get(code, 0) + 1

    top = max(counts.values())
    tied = [t for t in counts if counts[t] == top]
    winner = min(tied, key=lambda t: (nearest[t], TIE_ORDER.index(t)))
    # raw: most common land code; ties broken by the lower code for determinism
    raw_top = max(raw_counts.values())
    raw_mode = min(code for code, n in raw_counts.items() if n == raw_top)

    return {
        'raw': raw_mode,
        'simplified': winner,
        'dominantFraction': top / len(land),
        'landFraction': land_fraction,
        'tie': len(tied) > 1,
    }


def classify_window(ds, lat: float, lng: float):
    import rasterio.windows

    row, col = ds.index(lng, lat)
    half = WINDOW_PX // 2
    r0, r1 = max(0, row - half), min(ds.height, row + half + 1)
    c0, c1 = max(0, col - half), min(ds.width, col + half + 1)
    data = ds.read(1, window=rasterio.windows.Window(c0, r0, c1 - c0, r1 - r0))
    return classify_pixels(data, row - r0, col - c0, ds.nodata)


def classify(datasets, cache, lat, lng, year):
    if year < EARLIEST_EPOCH:
        return {'status': 'unknown_pre_1975'}
    epoch = nearest_epoch(year)
    cached = cache.get(lat, lng, epoch)
    if cached is not None:
        return cached
    sampled = classify_window(datasets[epoch], lat, lng)
    if sampled is None:
        result = {'status': 'no_valid_pixels'}
    else:
        result = {
            'status': 'classified',
            'epoch': epoch,
            'raw': sampled['raw'],
            'rawLabel': RAW_LABELS.get(sampled['raw'], 'unknown'),
            'simplified': sampled['simplified'],
            'dominantFraction': round(sampled['dominantFraction'], 3),
            'landFraction': round(sampled['landFraction'], 3),
            'tie': sampled['tie'],
        }
    cache.put(lat, lng, epoch, result)
    return result


def load_coords_by_id(map_path: Path) -> dict:
    out = {}
    for s in json.loads(map_path.read_text(encoding='utf-8')):
        if not isinstance(s, dict):
            continue
        try:
            lat = float(s['lat']); lng = float(s['lng']); year = int(s['year'])
        except (KeyError, TypeError, ValueError):
            continue
        out[str(s.get('id', '')).strip()] = (lat, lng, year)
    return out


METHODOLOGY = (
    f'Nearest GHS-SMOD R2023A epoch <= observation year (epochs: {EPOCHS}); a {WINDOW_PX}x{WINDOW_PX} '
    'pixel window (~4-5km) around the coordinate represents the general reported area, not the exact '
    'position. Codes grouped as rural (11-13), suburban (21) and urban (22, 23, 30). Water pixels (10) '
    'are excluded before counting; a window with no land pixels is reported as water. The most common '
    'category among land pixels is used (plurality, no "mixed" category); ties go to the tied category '
    'closest to the window centre. dominantFraction is that category\'s share of land pixels. '
    f'Observations before {EARLIEST_EPOCH} are not classified (no earlier epoch exists).'
)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--map', type=Path, default=Path('public/processed_data/uap_clean.json'))
    parser.add_argument('--raster-dir', type=Path, required=True,
                        help='folder with GHS-SMOD R2023A {epoch}.tif (EPSG:4326, 30 arcsec)')
    parser.add_argument('--cache-file', type=Path,
                        default=Path(tempfile.gettempdir()) / 'uap-settlement3-cache.json')
    parser.add_argument('--out-dir', type=Path, default=Path('public/data/sighting-context/settlement3'))
    args = parser.parse_args()

    try:
        import rasterio
    except ImportError:
        parser.error('rasterio is missing (pip install rasterio numpy).')

    missing = [e for e in EPOCHS if not (args.raster_dir / f'{e}.tif').is_file()]
    if missing:
        parser.error(f'Missing rasters for epochs {missing} in {args.raster_dir} -- download GHS-SMOD R2023A '
                     'from https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-smod/r2023a/4326/30asec/')

    datasets = {e: rasterio.open(args.raster_dir / f'{e}.tif') for e in EPOCHS}
    cache = SettlementCache(args.cache_file)
    coords_by_id = load_coords_by_id(args.map)
    print(f'{len(coords_by_id)} sightings with coordinates+year', flush=True)

    by_year = {}
    for sid, (lat, lng, year) in coords_by_id.items():
        by_year.setdefault(year, []).append((sid, lat, lng))

    status_counts, tier_counts = {}, {}
    ties = below_half = 0
    results_by_year = {}
    for year in sorted(by_year):
        year_results = {}
        for sid, lat, lng in by_year[year]:
            rec = classify(datasets, cache, lat, lng, year)
            year_results[sid] = rec
            status_counts[rec['status']] = status_counts.get(rec['status'], 0) + 1
            if rec['status'] == 'classified':
                tier_counts[rec['simplified']] = tier_counts.get(rec['simplified'], 0) + 1
                if rec['simplified'] != 'water':
                    ties += rec['tie']
                    below_half += rec['dominantFraction'] < 0.5
        results_by_year[year] = year_results
    cache.save()

    args.out_dir.mkdir(parents=True, exist_ok=True)
    years_written = []
    for year, year_results in results_by_year.items():
        payload = {
            'schemaVersion': 2,
            'year': year,
            'description': 'Approximate historical settlement category (rural / suburban / urban, from '
                           'GHS-SMOD R2023A) near each sighting\'s reported coordinates -- a geography label, '
                           'not a measured light-pollution or sky-darkness value.',
            'methodology': METHODOLOGY,
            'byId': year_results,
        }
        (args.out_dir / f'{year}.json').write_text(
            json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
        years_written.append(str(year))
    (args.out_dir / 'manifest.json').write_text(
        json.dumps({'schemaVersion': 2, 'years': sorted(years_written, key=int)}, indent=2) + '\n',
        encoding='utf-8')

    total = len(coords_by_id)
    print('\n=== Reconciliation ===')
    for status, n in sorted(status_counts.items()):
        print(f'  {status}: {n}')
    print(f'  sum check: {sum(status_counts.values())} (should equal {total})')
    print('Category distribution (classified):')
    for tier, n in sorted(tier_counts.items(), key=lambda kv: -kv[1]):
        print(f'  {tier}: {n}')
    print(f'Ties resolved by distance to centre: {ties}')
    print(f'Winning category below 50% of land pixels: {below_half}')
    print(f'{len(years_written)} years written -> {args.out_dir}')


if __name__ == '__main__':
    main()
