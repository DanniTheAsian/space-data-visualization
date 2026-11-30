// Map overlay: toggle heatmap and states + sighting count for the hovered state
function Toggle({ label, on, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={on ? "active" : undefined}
      onClick={onToggle}
    >
      {label} {on ? "on" : "off"}
    </button>
  );
}

export default function MapControls({
  showHeatmap,
  onToggleHeatmap,
  showStates,
  onToggleStates,
  stateName,
  count,
  year,
}) {
  return (
    <div className="map-controls">
      <div className="map-controls-toggles">
        <Toggle label="Heatmap" on={showHeatmap} onToggle={onToggleHeatmap} />
        <Toggle label="States" on={showStates} onToggle={onToggleStates} />
      </div>

      {showStates && (
        <div className="map-controls-count">
          {stateName ? (
            <>
              {stateName}: <strong>{count.toLocaleString("en-US")}</strong>{" "}
              {count === 1 ? "sighting" : "sightings"} in {year}
            </>
          ) : (
            <span className="map-controls-hint">
              Hover over a state to see its number of sightings
            </span>
          )}
        </div>
      )}
    </div>
  );
}
