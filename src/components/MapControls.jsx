import { RATE_COLORS, RATE_LABELS } from "../lib/statePopulation";

// Map overlay: toggle heatmap and states + numbers for the hovered state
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
  hovered,
}) {
  return (
    <div className="map-controls">
      <div className="map-controls-toggles">
        <Toggle label="Heatmap" on={showHeatmap} onToggle={onToggleHeatmap} />
        <Toggle label="States" on={showStates} onToggle={onToggleStates} />
      </div>

      {showStates && (
        <>
          <div className="map-controls-count">
            {hovered ? (
              <>
                <strong>{hovered.name}</strong>
                <div>{hovered.sightings}</div>
                {hovered.rate && <div>{hovered.rate}</div>}
                {hovered.note && (
                  <div className="map-controls-hint">{hovered.note}</div>
                )}
              </>
            ) : (
              <span className="map-controls-hint">
                Hover over a state to see its sightings
              </span>
            )}
          </div>

          {/* Adjusting for population keeps big states from standing out
              just because more people live there */}
          <div className="map-legend">
            <div className="map-legend-title">Sightings per 100,000 residents</div>
            <div className="map-legend-steps">
              {RATE_COLORS.map((color, i) => (
                <div key={color} className="map-legend-step">
                  <span className="map-legend-swatch" style={{ background: color }} />
                  {RATE_LABELS[i]}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
