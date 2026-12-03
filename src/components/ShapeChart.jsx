
import { useId, useMemo, useState } from "react";

import { filterByPeriod } from "../lib/period";
import { shapeIconUrl } from "../lib/shapeIcons";
import "./ShapeChart.css";

const TOP_COUNT = 5;

function ShapeRows({ rows, maxCount }) {
  return (
    <div className="shape-chart-rows" role="list" aria-label="Observations by shape">
      {rows.map(({ shape, count }) => (
        <div className="shape-chart-row" role="listitem" key={shape}>
          <img className="shape-chart-icon" src={shapeIconUrl(shape)} alt="" />
          <span className="shape-chart-name">{shape}</span>

          <div aria-hidden="true">
            <div
              className={
                count === maxCount ? "shape-chart-bar is-highest" : "shape-chart-bar"
              }
              style={{ width: `${(count / maxCount) * 100}%` }}
            />
          </div>

          <span className="shape-chart-count">{count}</span>
        </div>
      ))}
    </div>
  );
}

// Shows the most frequent shapes; the rest unfold with "Show more".
export default function ShapeChart({ sightings = [], year }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const moreId = useId();

  const chartData = useMemo(() => {
    const counts = {};

    filterByPeriod(sightings, year)
      .forEach((sighting) => {
        const shape = sighting.shape?.trim().toLowerCase();

        if (!shape) return;

        counts[shape] = (counts[shape] || 0) + 1;
      });

    return Object.entries(counts)
      .map(([shape, count]) => ({
        shape,
        count,
      }))
      .sort((a, b) => b.count - a.count);

  }, [sightings, year]);

  // Sorted descending, so the first row has the longest bar.
  const maxCount = chartData[0]?.count ?? 0;

  if (chartData.length === 0) {
    return <p>No sightings with a known shape{year == null ? "" : ` in ${year}`}.</p>;
  }

  return (
    <div className="shape-chart">
      <ShapeRows rows={chartData.slice(0, TOP_COUNT)} maxCount={maxCount} />

      {chartData.length > TOP_COUNT && (
        <>
          {/* Always rendered so the height can animate both ways */}
          <div
            id={moreId}
            className={isExpanded ? "shape-chart-more is-open" : "shape-chart-more"}
            inert={!isExpanded}
          >
            <div className="shape-chart-more-inner">
              <ShapeRows rows={chartData.slice(TOP_COUNT)} maxCount={maxCount} />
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
          </button>
        </>
      )}
    </div>
  );
}
