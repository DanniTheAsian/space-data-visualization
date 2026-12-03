
import { COLORS, SHAPE_COLORS } from "../theme";
import { useMemo } from "react";

import { filterByPeriod } from "../lib/period";
import "./ShapeChart.css";

export default function ShapeChart({ sightings = [], year }) {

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
    <div className="shape-chart" role="list" aria-label="Observations by shape">
      {chartData.map(({ shape, count }) => (
        <div className="shape-chart-row" role="listitem" key={shape}>
          <span className="shape-chart-name">{shape}</span>

          <div aria-hidden="true">
            <div
              className="shape-chart-bar"
              style={{
                width: `${(count / maxCount) * 100}%`,
                backgroundColor: SHAPE_COLORS[shape] || COLORS.shapeDefault,
              }}
            />
          </div>

          <span className="shape-chart-count">{count}</span>
        </div>
      ))}
    </div>
  );
}
