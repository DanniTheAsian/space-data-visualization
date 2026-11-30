// Kontrol oven på kortet: slå heatmap og stater til/fra + antal observationer i den hoverede stat
function Toggle({ label, on, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={on ? "active" : undefined}
      onClick={onToggle}
    >
      {label} {on ? "til" : "fra"}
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
        <Toggle label="Stater" on={showStates} onToggle={onToggleStates} />
      </div>

      {showStates && (
        <div className="map-controls-count">
          {stateName ? (
            <>
              {stateName}: <strong>{count.toLocaleString("da-DK")}</strong>{" "}
              {count === 1 ? "observation" : "observationer"} i {year}
            </>
          ) : (
            <span className="map-controls-hint">
              Hold musen over en stat for at se antal observationer
            </span>
          )}
        </div>
      )}
    </div>
  );
}
