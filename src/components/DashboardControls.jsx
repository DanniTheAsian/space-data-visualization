import { useRef } from "react";
import "./DashboardControls.css";

// Shared state should live in App.jsx so the map and side panel can use it.
export const DEFAULT_DASHBOARD_CONTROLS = {
  filters: { shape: "all" },
  layers: {
    sightings: true,
    pointsOfInterest: false, // future feature
    heatmap: "none", // future feature
  },
  views: {
    observations: false,
    shapes: false,
    wordcloud: false,
    timeline: false,
  },
};

const SHAPE_OPTIONS = [
  ["sphere", "Sphere"],
  ["disk", "Disk"],
  ["triangle", "Triangle"],
  ["cigar", "Cigar"],
  ["orb", "Orb"],
  ["light", "Light"],
  ["oval", "Oval"],
  ["changing", "Changing"],
  ["cone", "Cone"],
  ["cross", "Cross"],
  ["cube", "Cube"],
  ["chevron", "Chevron"],
  ["cylinder", "Cylinder"],
  ["diamond", "Diamond"],
  ["egg", "Egg"],
  ["fireball", "Fireball"],
  ["flash", "Flash"],
  ["formation", "Formation"],
  ["other", "Other"],
  ["rectangle", "Rectangle"],
  ["star", "Star"],
  ["circle", "Circle"],
  ["teardrop", "Teardrop"],
  ["unknown", "Unknown"],
].sort((a, b) => a[1].localeCompare(b[1], "en"));

// Reuse the same SVG assets and colors used by UfoMap.
// A native <select> cannot reliably render an image within an <option>,
// so the UFO shape filter uses a keyboard-accessible <details> picker.
const SHAPE_COLORS = {
  fireball: "#ff7a1a",
  light: "#fff27a",
  triangle: "#39ff14",
  disk: "#00e5ff",
  circle: "#ff4fd8",
};
const DEFAULT_ICON_COLOR = "#e2e8f0";
const rawShapeSvgs = import.meta.glob("../assets/[0-9][0-9]-*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});
const SHAPE_ICON_URLS = Object.fromEntries(
  Object.entries(rawShapeSvgs).map(([path, svg]) => {
    const shape = path.split("/").pop().replace(/^\d+-/, "").replace(/\.svg$/i, "");
    const color = SHAPE_COLORS[shape] ?? DEFAULT_ICON_COLOR;
    return [shape, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replaceAll("#1e293b", color))}`];
  })
);

function ShapeOptionContent({ value, label, count }) {
  const icon = value === "all" ? null : SHAPE_ICON_URLS[value] ?? SHAPE_ICON_URLS.unknown;

  return (
    <span className="dc-shape-option-content">
      <span className="dc-shape-name">{label}</span>
      {icon && <img className="dc-shape-icon" src={icon} alt="" aria-hidden="true" />}
      <span className="dc-shape-count">({count.toLocaleString("en-US")})</span>
    </span>
  );
}

const VIEW_OPTIONS = [
  ["observations", "Observations chart"],
  ["shapes", "Shape distribution"],
  ["wordcloud", "Word Cloud"],
  ["timeline", "Historical & cultural timeline"],
];

export default function DashboardControls({ controls, onChange, shapeCounts = {}, year }) {
  const shapePickerRef = useRef(null);
  const shapeSummaryRef = useRef(null);
  const selectedShape =
    controls.filters.shape === "all"
      ? ["all", "All UFO shapes"]
      : SHAPE_OPTIONS.find(([value]) => value === controls.filters.shape) ?? ["unknown", "Unknown"];

  function selectShape(value) {
    update("filters", "shape", value);
    if (shapePickerRef.current) shapePickerRef.current.open = false;
    shapeSummaryRef.current?.focus();
  }

  function handleShapePickerKeyDown(event) {
    if (event.key === "Escape" && shapePickerRef.current?.open) {
      event.preventDefault();
      shapePickerRef.current.open = false;
      shapeSummaryRef.current?.focus();
    }
  }
  function update(group, key, value) {
    onChange((previous) => ({
      ...previous,
      [group]: { ...previous[group], [key]: value },
    }));
  }

  function resetAll() {
    onChange({
      filters: { ...DEFAULT_DASHBOARD_CONTROLS.filters },
      layers: { ...DEFAULT_DASHBOARD_CONTROLS.layers },
      views: { ...DEFAULT_DASHBOARD_CONTROLS.views },
    });
  }

  return (
    <section className="dc-panel" aria-label="Dashboard controls">
      <header className="dc-header">
        <div>
          <h2>Dashboard Controls</h2>
          <p>Customize your exploration</p>
        </div>
        <button type="button" className="dc-reset" onClick={resetAll}>
          Reset all
        </button>
      </header>

      <details className="dc-section">
        <summary>Filters</summary>
        <div className="dc-content">
          <span className="dc-field-label" id="dc-shape-filter-label">
            UFO shape
          </span>
          <details className="dc-shape-picker" ref={shapePickerRef} onKeyDown={handleShapePickerKeyDown}>
            <summary id="dc-shape-filter" ref={shapeSummaryRef} aria-labelledby="dc-shape-filter-label dc-shape-filter">
              <ShapeOptionContent
                value={selectedShape[0]}
                label={selectedShape[1]}
                count={shapeCounts[selectedShape[0]] ?? 0}
              />
              <span className="dc-shape-chevron" aria-hidden="true">▾</span>
            </summary>
            <div className="dc-shape-options" aria-label="Choose UFO shape">
              <button
                type="button"
                className={`dc-shape-option ${controls.filters.shape === "all" ? "is-selected" : ""}`}
                aria-pressed={controls.filters.shape === "all"}
                onClick={() => selectShape("all")}
              >
                <ShapeOptionContent
                  value="all"
                  label="All UFO shapes"
                  count={shapeCounts.all ?? 0}
                />
              </button>
              {SHAPE_OPTIONS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`dc-shape-option ${controls.filters.shape === value ? "is-selected" : ""}`}
                  aria-pressed={controls.filters.shape === value}
                  onClick={() => selectShape(value)}
                >
                  <ShapeOptionContent
                    value={value}
                    label={label}
                    count={shapeCounts[value] ?? 0}
                  />
                </button>
              ))}
            </div>
          </details>
          <p className="dc-help">
            Counts for {year}. Use the Year Slider above to change the year.
          </p>
        </div>
      </details>

      <details className="dc-section">
        <summary>Map Layers</summary>
        <div className="dc-content">
          <label className="dc-option">
            <input
              type="checkbox"
              checked={controls.layers.sightings}
              onChange={(event) =>
                update("layers", "sightings", event.target.checked)
              }
            />
            <span>UFO sightings</span>
          </label>

          <label className="dc-option dc-option-disabled">
            <input type="checkbox" disabled checked={false} />
            <span>Points of Interest</span>
            <span className="dc-soon">Coming soon</span>
          </label>
          <p className="dc-help">Area 51 and other notable locations.</p>

          <label className="dc-option dc-option-disabled">
            <input type="checkbox" disabled checked={false} />
            <span>Heatmap overlay</span>
            <span className="dc-soon">Coming soon</span>
          </label>
          <label className="dc-field-label" htmlFor="dc-heatmap-type">
            Heatmap type
          </label>
          <select id="dc-heatmap-type" disabled value="none" onChange={() => {}}>
            <option value="none">Select a heatmap</option>
            <option value="light-pollution">Light pollution</option>
            <option value="education">Education level</option>
            <option value="visibility">Visibility</option>
          </select>
        </div>
      </details>

      <details className="dc-section">
        <summary>Dashboard Views</summary>
        <div className="dc-content">
          {VIEW_OPTIONS.map(([key, label]) => (
            <label className="dc-option" key={key}>
              <input
                type="checkbox"
                checked={controls.views[key]}
                onChange={(event) =>
                  update("views", key, event.target.checked)
                }
              />
              <span>{label}</span>
            </label>
          ))}
          {!Object.values(controls.views).some(Boolean) && (
            <p className="dc-help" role="status">
              All dashboard views are hidden. Select at least one to show it.
            </p>
          )}
        </div>
      </details>
    </section>
  );
}
