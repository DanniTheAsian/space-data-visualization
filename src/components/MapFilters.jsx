import L from "leaflet";
import { useEffect, useRef } from "react";

import { shapeIconUrl } from "../lib/shapeIcons";
import "./MapFilters.css";

function FilterChip({ label, icon, clearLabel, onClear }) {
  return (
    <div className="map-filter-chip">
      {icon && <img src={icon} alt="" />}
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

// The selected state, year and shape, in the map's top right corner.
// year is null when all years are shown.
export default function MapFilters({
  selectedState,
  year,
  selectedShape,
  onClearState,
  onClearYear,
  onClearShape,
}) {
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
      {selectedShape && (
        <FilterChip
          label={selectedShape[0].toUpperCase() + selectedShape.slice(1)}
          icon={shapeIconUrl(selectedShape)}
          clearLabel="Show all shapes"
          onClear={onClearShape}
        />
      )}
    </div>
  );
}
