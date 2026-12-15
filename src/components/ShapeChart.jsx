
import { useId, useMemo, useState } from "react";

import { FROM_COLOR, TO_COLOR } from "../lib/compare";
import { filterByPeriod } from "../lib/period";
import { shapeIconUrl } from "../lib/shapeIcons";
import "./ShapeChart.css";

const TOP_COUNT = 5;

// One shape: icon, name, then the bars and count given as children.
// The whole row is a button that limits the dashboard to the shape.
function ShapeRow({ shape, className = "", selectedShape, onSelect, children }) {
  const isSelected = shape === selectedShape;
  const isDimmed = selectedShape != null && !isSelected;

  return (
    <div role="listitem">
      <button
        type="button"
        className={`shape-chart-row ${className} ${isDimmed ? "is-dimmed" : ""}`}
        aria-pressed={isSelected}
        onClick={() => onSelect(shape)}
      >
        <img className="shape-chart-icon" src={shapeIconUrl(shape)} alt="" />
        <span className="shape-chart-name">{shape}</span>
        {children}
      </button>
    </div>
  );
}

// Compare: one bar per year in each row. rows = [{ shape, from, to }]
function CompareRows({ rows, maxCount, selectedShape, onSelect }) {
  const width = (count) => `${maxCount > 0 ? (count / maxCount) * 100 : 0}%`;

  return (
    <div className="shape-chart-rows" role="list" aria-label="Observations by shape">
      {rows.map(({ shape, from, to }) => (
        <ShapeRow key={shape} shape={shape} className="is-compare" selectedShape={selectedShape} onSelect={onSelect}>
          <span className="shape-chart-bars" aria-hidden="true">
            <span className="shape-chart-bar" style={{ width: width(from), background: FROM_COLOR }} />
            <span className="shape-chart-bar" style={{ width: width(to), background: TO_COLOR }} />
          </span>

          <span className="shape-chart-count">
            {from} → {to}
          </span>
        </ShapeRow>
      ))}
    </div>
  );
}

function countShapes(sightings, year) {
  const counts = {};
  filterByPeriod(sightings, year).forEach((sighting) => {
    const shape = sighting.shape?.trim().toLowerCase();
    if (shape) counts[shape] = (counts[shape] || 0) + 1;
  });
  return counts;
}

function ShapeRows({ rows, maxCount, selectedShape, onSelect }) {
  return (
    <div className="shape-chart-rows" role="list" aria-label="Observations by shape">
      {rows.map(({ shape, count }) => (
        <ShapeRow key={shape} shape={shape} selectedShape={selectedShape} onSelect={onSelect}>
          <span aria-hidden="true">
            <span
              className="shape-chart-bar"
              style={{ width: `${(count / maxCount) * 100}%` }}
            />
          </span>

          <span className="shape-chart-count">{count}</span>
        </ShapeRow>
      ))}
    </div>
  );
}

// Shows the most frequent shapes; the rest unfold with "Show more".
// With compare = { from, to } each shape gets a bar per year, sorted by the second year.
// sightings holds every shape, also when one is selected.
export default function ShapeChart({
  sightings = [],
  year,
  compare = null,
  selectedShape = null,
  onShapeSelect,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const moreId = useId();

  const chartData = useMemo(() => {
    if (compare) {
      const from = countShapes(sightings, compare.from);
      const to = countShapes(sightings, compare.to);
      return [...new Set([...Object.keys(from), ...Object.keys(to)])]
        .map((shape) => ({ shape, from: from[shape] || 0, to: to[shape] || 0 }))
        .sort((a, b) => b.to - a.to || b.from - a.from);
    }

    return Object.entries(countShapes(sightings, year))
      .map(([shape, count]) => ({
        shape,
        count,
      }))
      .sort((a, b) => b.count - a.count);

  }, [sightings, year, compare]);

  // Sorted descending, so the first row has the longest bar.
  const maxCount = compare
    ? Math.max(0, ...chartData.map((row) => Math.max(row.from, row.to)))
    : chartData[0]?.count ?? 0;
  const rowProps = { maxCount, selectedShape, onSelect: onShapeSelect };
  const Rows = compare ? CompareRows : ShapeRows;

  if (chartData.length === 0) {
    const when = compare
      ? ` in ${compare.from} or ${compare.to}`
      : year == null ? "" : ` in ${year}`;
    return <p>No sightings with a known shape{when}.</p>;
  }

  return (
    <div className="shape-chart">
      <Rows rows={chartData.slice(0, TOP_COUNT)} {...rowProps} />

      {chartData.length > TOP_COUNT && (
        <>
          {/* Always rendered so the height can animate both ways */}
          <div
            id={moreId}
            className={isExpanded ? "shape-chart-more is-open" : "shape-chart-more"}
            inert={!isExpanded}
          >
            <div className="shape-chart-more-inner">
              <Rows rows={chartData.slice(TOP_COUNT)} {...rowProps} />
            </div>
          </div>

          <button
            type="button"
            className="shape-chart-toggle"
            aria-expanded={isExpanded}
            aria-controls={moreId}
            onClick={() => setIsExpanded((open) => !open)}
          >
            {isExpanded ? "Show less" : "Show more"}
            <svg aria-hidden="true" viewBox="0 0 24 24" className="shape-chart-chevron">
              <path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
