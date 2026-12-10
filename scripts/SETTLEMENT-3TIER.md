# Settlement type in three categories (experiment)

This branch replaces PR 1's five settlement types (Urban centre / Urban / Suburban /
Rural / Mixed) with three: **Urban / Suburban / Rural**. It is an experiment, so the
group can compare the two versions.

## Source
GHS-SMOD R2023A (European Commission, Joint Research Centre), the Degree of
Urbanisation applied to a global 1 km grid, with epochs 1975–2020 every 5 years. The
official class definitions are in *GHSL Data Package 2023*, pp. 50–52,
doi:10.2760/098587.

## Grouping

| Category | GHS-SMOD codes (official names) |
|---|---|
| Urban | 30 Urban centre, 23 Dense urban cluster, 22 Semi-dense urban cluster |
| Suburban | 21 Suburban or peri-urban grid cell |
| Rural | 13 Rural cluster, 12 Low density rural, 11 Very low density rural |
| *(Water, not in the chart)* | 10 Water grid cell |

This grouping is the project's own. GHS-SMOD's official three-class level is
different: Urban centre (30) / Urban cluster (21–23) / Rural (11–13).

## Method
| | PR 1 | This branch |
|---|---|---|
| Epoch | Nearest epoch ≤ observation year; none before 1975 | Same |
| Window | 5×5 pixels (~4–5 km) around the reported coordinate | Same |
| Water pixels | Count as their own category in the window | **Excluded** before counting (as in JRC's own majority filtering, Data Package footnote 31). A window with no land pixels → `water` |
| Rule | Dominant category must cover ≥ 60 % of the window, otherwise "Mixed" | **Plurality**: the most common category among land pixels wins, with no "Mixed" |
| Ties | Alphabetical (favours rural) | The tied category closest to the window centre, then urban > suburban > rural |

Each record keeps `dominantFraction` (the winner's share of land pixels),
`landFraction` and `tie`, so the uncertainty is still in the data even though it is
not shown.

## Files (committed, like the rest of the runtime data)
- `public/data/sighting-context/settlement3/{year}.json` + `manifest.json`: one record
  per sighting, read by `SightingWindow.jsx`
- `public/data/sighting-context/settlement3-by-id.json`: compact lookup, read by
  `SettlementChart.jsx`

The 5-type `settlement/` and `settlement-by-id.json` are left as they are.

## Rebuild
```sh
# rasterio + numpy (e.g. ../space-data-starlink-venv)
python scripts/build-settlement-3tier.py --raster-dir <folder with GHS-SMOD R2023A 1975.tif ... 2020.tif>
node scripts/build-settlement-lookup.js
```
The rasters (EPSG:4326, 30 arcsec) are at
https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-smod/r2023a/4326/30asec/
