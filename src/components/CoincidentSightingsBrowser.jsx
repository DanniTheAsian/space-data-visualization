import { useMemo, useState } from "react";
import { shapeColor } from "../lib/shapeIcons";
import "./CoincidentSightingsBrowser.css";

// Past this many distinct years, individual year bars get too thin to read or
// click reliably -- bucket by decade instead (e.g. the Las Vegas coincident
// group spans 1947-2024).
const DECADE_BUCKET_THRESHOLD = 20;

function getYear(s) {
  const n = Number(s.year);
  if (Number.isFinite(n)) return n;
  const match = /^(\d{4})/.exec(String(s.date || ""));
  return match ? Number(match[1]) : null;
}

// Reports spell shapes inconsistently ("Light" / "light"): count and filter
// them as one shape.
function shapeKey(shape) {
  return String(shape || "unknown").trim().toLowerCase() || "unknown";
}

function shapeLabel(key) {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function bucketKeyFor(year, useDecades) {
  return useDecades ? Math.floor(year / 10) * 10 : year;
}

function buildYearBuckets(sightings) {
  const years = sightings.map(getYear).filter((y) => y != null);
  if (!years.length) return { buckets: [], useDecades: false };

  const useDecades = new Set(years).size > DECADE_BUCKET_THRESHOLD;
  const counts = new Map();
  for (const y of years) {
    const key = bucketKeyFor(y, useDecades);
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const buckets = [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, count]) => ({
      key,
      count,
      label: useDecades ? `${key}s` : String(key),
    }));

  return { buckets, useDecades };
}

export default function CoincidentSightingsBrowser({ sightings, getShape, onSelect }) {
  const [selectedBucketKey, setSelectedBucketKey] = useState(null);
  const [selectedShape, setSelectedShape] = useState(null);

  const { buckets, useDecades } = useMemo(() => buildYearBuckets(sightings), [sightings]);
  const maxBucketCount = useMemo(
    () => buckets.reduce((max, b) => Math.max(max, b.count), 0),
    [buckets]
  );

  const shapeCounts = useMemo(() => {
    const counts = new Map();
    for (const s of sightings) {
      const shape = shapeKey(getShape(s));
      counts.set(shape, (counts.get(shape) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [sightings, getShape]);

  const filtered = useMemo(() => {
    return sightings.filter((s) => {
      if (selectedBucketKey != null) {
        const year = getYear(s);
        if (year == null || bucketKeyFor(year, useDecades) !== selectedBucketKey) {
          return false;
        }
      }
      if (selectedShape && shapeKey(getShape(s)) !== selectedShape) return false;
      return true;
    });
  }, [sightings, selectedBucketKey, selectedShape, useDecades, getShape]);

  const hasFilters = selectedBucketKey != null || selectedShape != null;

  return (
    <div className="sighting-popup coincident-browser">
      <div className="coincident-browser-header">
        <span className="popup-label">
          {hasFilters
            ? `${filtered.length} OF ${sightings.length} SIGHTINGS`
            : `${sightings.length} SIGHTINGS AT THIS LOCATION`}
        </span>
        {hasFilters && (
          <button
            type="button"
            className="coincident-clear-filters"
            onClick={() => {
              setSelectedBucketKey(null);
              setSelectedShape(null);
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {buckets.length > 1 && (
        <div className="coincident-histogram" role="group" aria-label="Filter by year">
          <div className="coincident-histogram-bars">
            {buckets.map((b) => {
              const active = selectedBucketKey === b.key;
              const heightPct = maxBucketCount ? Math.max(8, (b.count / maxBucketCount) * 100) : 8;
              return (
                <button
                  type="button"
                  key={b.key}
                  className={`coincident-bar${active ? " is-active" : ""}`}
                  style={{ height: `${heightPct}%` }}
                  title={`${b.label}: ${b.count} sighting${b.count === 1 ? "" : "s"}`}
                  aria-pressed={active}
                  onClick={() => setSelectedBucketKey(active ? null : b.key)}
                />
              );
            })}
          </div>
          <div className="coincident-histogram-axis">
            <span>{buckets[0].label}</span>
            <span>{buckets[buckets.length - 1].label}</span>
          </div>
        </div>
      )}

      {shapeCounts.length > 1 && (
        <label className={selectedShape ? "coincident-shape-select is-active" : "coincident-shape-select"}>
          <span
            className="coincident-chip-dot"
            style={{ background: selectedShape ? shapeColor(selectedShape) : "transparent" }}
            aria-hidden="true"
          />
          <select
            value={selectedShape ?? ""}
            aria-label="Filter by shape"
            onChange={(event) => setSelectedShape(event.target.value || null)}
          >
            <option value="">All shapes ({sightings.length})</option>
            {shapeCounts.map(([shape, count]) => (
              <option key={shape} value={shape}>
                {shapeLabel(shape)} ({count})
              </option>
            ))}
          </select>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="coincident-shape-chevron">
            <path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </label>
      )}

      <ul className="coincident-list">
        {filtered.map((s) => {
          const shape = shapeKey(getShape(s));
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onSelect(s)}>
                <span className="coincident-list-dot" style={{ background: shapeColor(shape) }} />
                {s.date} · {shapeLabel(shape)}
              </button>
            </li>
          );
        })}
        {filtered.length === 0 && (
          <li className="coincident-empty">No sightings match these filters.</li>
        )}
      </ul>
    </div>
  );
}
