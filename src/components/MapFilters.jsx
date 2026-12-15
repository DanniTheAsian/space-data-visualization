import L from "leaflet";
import { useEffect, useRef } from "react";

import "./MapFilters.css";

function FilterChip({ label, clearLabel, onClear }) {
  return (
    <div className="map-filter-chip">
      <span>
        <span className="visually-hidden">Showing data for </span>
        {label}
      </span>
      <button type="button" aria-label={clearLabel} title={clearLabel} onClick={onClear}>
        ✕
      </button>
    </div>
  );
}

// The selected state and year, in the map's top right corner.
// year is null when all years are shown.
export default function MapFilters({ selectedState, year, onClearState, onClearYear }) {
  const rootRef = useRef(null);

  // Clicks on a chip must not also reach the map underneath
  useEffect(() => {
    L.DomEvent.disableClickPropagation(rootRef.current);
  }, []);

  return (
    <div className="map-filters" ref={rootRef}>
      {selectedState && (
        <FilterChip
          label={selectedState.name}
          clearLabel="Clear selected state"
          onClear={onClearState}
        />
      )}
      {year != null && (
        <FilterChip label={year} clearLabel="Show all years" onClear={onClearYear} />
      )}
    </div>
  );
}
