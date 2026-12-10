import { useEffect, useMemo, useState } from 'react';
import SightingContext from './SightingContext';
import { formatShapeLabel, US_STATE_NAMES } from '../data/sightingDisplay';
import './SightingWindow.css';

// Static, small derived summaries only; never fetch raw satellite orbit files.
const BASE = import.meta.env.BASE_URL ?? '/';
const manifestCache = new Map();
const fileCache = new Map();

async function getJson(path) {
  const response = await fetch(`${BASE}${path}`);
  if (!response.ok) throw new Error(`Missing context file (${response.status}): ${path}`);
  return response.json();
}
function cachedJson(path, fallback = null) {
  if (!fileCache.has(path)) {
    fileCache.set(path, getJson(path).catch(() => {
      fileCache.delete(path);
      return fallback;
    }));
  }
  return fileCache.get(path);
}
function cachedManifest(path) {
  if (!manifestCache.has(path)) {
    manifestCache.set(path, getJson(path).catch(() => ({ dates: [], years: [] })));
  }
  return manifestCache.get(path);
}

// Only the solar/light data is needed now (drives screenLaunches' radius
// tiering, and the Astronomical Context light-condition row) -- the old
// per-date Starlink-screening fetch was Satellites-only.
function useSkyData(date) {
  const [state, setState] = useState({ sky: null, loading: false });
  useEffect(() => {
    let live = true;
    setState({ sky: null, loading: Boolean(date) });
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setState({ sky: null, loading: false });
      return () => { live = false; };
    }
    const year = date.slice(0, 4);
    cachedManifest('data/sighting-context/sky/manifest.json').then((manifest) =>
      (manifest?.years ?? []).map(String).includes(year)
        ? cachedJson(`data/sighting-context/sky/${year}.json`)
        : null
    ).then((skyFile) => {
      if (live) setState({ sky: skyFile, loading: false });
    }).catch(() => {
      if (live) setState({ sky: null, loading: false });
    });
    return () => { live = false; };
  }, [date]);
  return state;
}

// Settlement classification (GHS-SMOD, sighting-context-settlement/) -- a
// geography label, not a measured light-pollution value. Shown once, in the
// header's "Geography" row -- never duplicated inside Astronomical Context.
function useSettlementData(date) {
  const [state, setState] = useState({ settlement: null, loading: false });
  useEffect(() => {
    let live = true;
    setState({ settlement: null, loading: Boolean(date) });
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setState({ settlement: null, loading: false });
      return () => { live = false; };
    }
    const year = date.slice(0, 4);
    cachedManifest('data/sighting-context/settlement/manifest.json').then((manifest) =>
      (manifest?.years ?? []).map(String).includes(year)
        ? cachedJson(`data/sighting-context/settlement/${year}.json`)
        : null
    ).then((settlementFile) => {
      if (live) setState({ settlement: settlementFile, loading: false });
    }).catch(() => {
      if (live) setState({ settlement: null, loading: false });
    });
    return () => { live = false; };
  }, [date]);
  return state;
}

// On-demand report metadata (sighting-context-integration/build-report-meta.py)
// -- short NUFORC summary (never a full witness testimony), recovered
// duration/status fields, and a direct link to the original report. Fetched
// the same manifest-gated way as sky/settlement/astro, loaded only when a
// sighting with this id/year is actually shown.
function useReportMeta(date) {
  const [state, setState] = useState({ reportMeta: null, loading: false });
  useEffect(() => {
    let live = true;
    setState({ reportMeta: null, loading: Boolean(date) });
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setState({ reportMeta: null, loading: false });
      return () => { live = false; };
    }
    const year = date.slice(0, 4);
    cachedManifest('data/sighting-context/report-meta/manifest.json').then((manifest) =>
      (manifest?.years ?? []).map(String).includes(year)
        ? cachedJson(`data/sighting-context/report-meta/${year}.json`)
        : null
    ).then((reportMetaFile) => {
      if (live) setState({ reportMeta: reportMetaFile, loading: false });
    }).catch(() => {
      if (live) setState({ reportMeta: null, loading: false });
    });
    return () => { live = false; };
  }, [date]);
  return state;
}

// Raw Starlink overhead numbers (sighting-context-starlink/build-starlink-overhead.py)
// -- countSunlitAbove15, nBrighterThan5, and a tri-state `status` so a
// genuinely-evaluated zero is never confused with "not evaluated" (daylight
// or no usable orbital snapshot). Exposes the already-calculated fields
// directly; no number here is ever parsed out of description text.
function useStarlinkData(date) {
  const [state, setState] = useState({ starlink: null, loading: false });
  useEffect(() => {
    let live = true;
    setState({ starlink: null, loading: Boolean(date) });
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setState({ starlink: null, loading: false });
      return () => { live = false; };
    }
    const year = date.slice(0, 4);
    cachedManifest('data/sighting-context/starlink/manifest.json').then((manifest) =>
      (manifest?.years ?? []).map(String).includes(year)
        ? cachedJson(`data/sighting-context/starlink/${year}.json`)
        : null
    ).then((starlinkFile) => {
      if (live) setState({ starlink: starlinkFile, loading: false });
    }).catch(() => {
      if (live) setState({ starlink: null, loading: false });
    });
    return () => { live = false; };
  }, [date]);
  return state;
}

function useAstroData(date) {
  const [state, setState] = useState({ astro: null, loading: false });
  useEffect(() => {
    let live = true;
    setState({ astro: null, loading: Boolean(date) });
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setState({ astro: null, loading: false });
      return () => { live = false; };
    }
    const year = date.slice(0, 4);
    cachedManifest('data/sighting-context/astro/manifest.json').then((manifest) =>
      (manifest?.years ?? []).map(String).includes(year)
        ? cachedJson(`data/sighting-context/astro/${year}.json`)
        : null
    ).then((astroFile) => {
      if (live) setState({ astro: astroFile, loading: false });
    }).catch(() => {
      if (live) setState({ astro: null, loading: false });
    });
    return () => { live = false; };
  }, [date]);
  return state;
}

// Mirrors useSkyData/useAstroData's manifest-gated pattern.
function useLaunchCatalog(date) {
  const year = /^\d{4}/.test(String(date ?? '')) ? String(date).slice(0, 4) : null;
  const [state, setState] = useState({ launches: null, loading: false });
  useEffect(() => {
    let live = true;
    if (!year) {
      setState({ launches: null, loading: false });
      return () => { live = false; };
    }
    setState({ launches: null, loading: true });
    cachedManifest('data/sighting-context/launches/manifest.json').then((manifest) =>
      (manifest?.years ?? []).map(String).includes(year)
        ? cachedJson(`data/sighting-context/launches/${year}.json`)
        : null
    ).then((file) => {
      if (live) setState({ launches: file?.launches ?? null, loading: false });
    }).catch(() => {
      if (live) setState({ launches: null, loading: false });
    });
    return () => { live = false; };
  }, [year]);
  return state;
}

// Settlement classification is a geography label (GHS-SMOD), never a
// measured light-pollution value -- shown once, in the header. "Mixed
// settlement types" is this project's own uncertainty label (the window
// didn't clear the existing 60% dominance threshold), not an official
// GHS-SMOD category -- see sighting-context-settlement/METHODOLOGY.md.
const SETTLEMENT_LABEL_SIMPLE = {
  'urban_centre': 'Urban centre',
  'urban': 'Urban',
  'suburban': 'Suburban',
  'rural': 'Rural',
  'mixed': 'Mixed settlement types',
  'water': 'Water',
};

const MIXED_SETTLEMENT_EXPLANATION =
  'The surrounding area contains several settlement types, with no single type clearly ' +
  'dominating. The exact witness location is unknown.';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatParts(year, month, day, hh, mm) {
  const monthName = MONTH_NAMES[month - 1] ?? String(month);
  const datePart = `${monthName} ${day}, ${year}`;
  if (hh == null || mm == null) return datePart;
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = ((hh + 11) % 12) + 1;
  return `${datePart} at ${h12}:${String(mm).padStart(2, '0')} ${period}`;
}

// Prefer the NUFORC-enriched "MM/DD/YYYY HH:MM" string when present, else
// combine the dataset's own date with its hh/mm fields, else date-only.
// Always local/reported time -- never converted to or interpreted as UTC.
//
// NUFORC's export uses 00:00 as an implicit "no time given" placeholder far
// more often than witnesses actually report an exact midnight sighting (see
// sighting-context-v3/build-visibility.py's possible_default_midnight check,
// which excludes these from sun-angle calculations for the same reason) --
// applying the same standard here so the header never implies a precise
// time that isn't actually known.
function formatSightingDateTime(sighting) {
  const occurredMatch = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/.exec(String(sighting?.occurredAt ?? '').trim());
  if (occurredMatch) {
    const [, mo, day, year, hhStr, mmStr] = occurredMatch;
    const hh = Number(hhStr);
    const mm = Number(mmStr);
    const isDefaultMidnight = hh === 0 && mm === 0;
    return formatParts(Number(year), Number(mo), Number(day), isDefaultMidnight ? null : hh, isDefaultMidnight ? null : mm);
  }
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(sighting?.date ?? '').slice(0, 10));
  if (!dateMatch) return String(sighting?.date ?? 'Unknown date');
  const [, year, mo, day] = dateMatch;
  const hh = Number(sighting?.hh);
  const mm = Number(sighting?.mm);
  const hasTime = Number.isFinite(hh) && Number.isFinite(mm) && !(hh === 0 && mm === 0);
  return formatParts(Number(year), Number(mo), Number(day), hasTime ? hh : null, hasTime ? mm : null);
}

export default function SightingWindow({ sighting }) {
  const date = String(sighting?.date ?? '').slice(0, 10);
  const dateTime = useMemo(() => formatSightingDateTime(sighting), [sighting]);
  const { sky: skyFile } = useSkyData(date);
  const { astro: astroFile } = useAstroData(date);
  const { settlement: settlementFile } = useSettlementData(date);
  const { starlink: starlinkFile } = useStarlinkData(date);
  const { launches } = useLaunchCatalog(date);
  const { reportMeta: reportMetaFile } = useReportMeta(date);

  if (!sighting) return null;

  const id = String(sighting?.id ?? '');
  const skyRecord = skyFile?.byId?.[id] ?? null;
  const settlementRecord = settlementFile?.byId?.[id] ?? null;
  const reportMetaRecord = reportMetaFile?.byId?.[id] ?? null;

  const cityState = [sighting.city, sighting.state].filter(Boolean).join(', ') || 'Unknown location';
  const stateFullName = US_STATE_NAMES[sighting.state] ?? null;
  const location = stateFullName ? `${cityState} (${stateFullName})` : cityState;
  const isMixedSettlement = settlementRecord?.status === 'classified' && settlementRecord?.simplified === 'mixed';
  const settlementTypeLabel = settlementRecord?.status === 'classified'
    ? SETTLEMENT_LABEL_SIMPLE[settlementRecord.simplified] ?? null
    : null;

  const hasReportDetails = Boolean(reportMetaRecord) && [
    Number.isFinite(reportMetaRecord?.durationSec),
    Boolean(reportMetaRecord?.reportedAt),
    Boolean(reportMetaRecord?.locationPrecision),
    Boolean(reportMetaRecord?.mediaIncluded),
    Boolean(reportMetaRecord?.explanation),
  ].some(Boolean);

  return (
    <div className="sighting-modal">
      <div className="modal-header">
        <div className="modal-label">UAP SIGHTING #{sighting.id}</div>
        <h2>{location}</h2>
      </div>

      <div className="modal-meta-list">
        <div className="modal-meta-row">
          <span>Date &amp; Time</span>
          <strong>{dateTime}</strong>
        </div>
        {settlementTypeLabel && (
          <div className="modal-meta-row">
            <span>Settlement type</span>
            <strong>
              {settlementTypeLabel}
              {isMixedSettlement && (
                <span className="modal-info-icon" tabIndex={0} role="img"
                  aria-label={`Mixed settlement types: ${MIXED_SETTLEMENT_EXPLANATION}`}
                  title={MIXED_SETTLEMENT_EXPLANATION}>ⓘ</span>
              )}
            </strong>
          </div>
        )}
        <div className="modal-meta-row">
          <span>Shape</span>
          <strong>{formatShapeLabel(sighting.shape)}</strong>
        </div>
      </div>

      <p className="sc3-fine modal-location-note">
        Location shown is approximate (~5 km, marked on the map) — not the witness's exact
        position.
      </p>

      {reportMetaRecord?.summary && (
        <div className="modal-section">
          <h3>Witness Description</h3>
          <p>{reportMetaRecord.summary}</p>
          <p className="sc3-fine">This is a short summary of the original report.</p>
        </div>
      )}

      {reportMetaRecord?.nuforcUrl && (
        <a className="modal-link" href={reportMetaRecord.nuforcUrl} target="_blank" rel="noopener noreferrer">
          View NUFORC report ↗
        </a>
      )}

      {hasReportDetails && (
        <div className="modal-section modal-report-details">
          <h3>Report Details</h3>
          <p className="sc3-meta">
            {[
              Number.isFinite(reportMetaRecord.durationSec) ? `Duration: ~${reportMetaRecord.durationSec.toLocaleString('en-US')}s` : null,
              reportMetaRecord.reportedAt ? `Reported: ${reportMetaRecord.reportedAt}` : null,
              reportMetaRecord.locationPrecision ? `Location precision: ${reportMetaRecord.locationPrecision}` : null,
              reportMetaRecord.mediaIncluded ? 'Media included' : null,
            ].filter(Boolean).join(' · ')}
          </p>
          {reportMetaRecord.explanation && (
            <p className="sc3-fine">NUFORC explanation note: {reportMetaRecord.explanation}</p>
          )}
        </div>
      )}

      <SightingContext
        sighting={sighting}
        skyRecord={skyRecord}
        astroFile={astroFile}
        starlinkFile={starlinkFile}
        launches={launches}
      />
    </div>
  );
}
