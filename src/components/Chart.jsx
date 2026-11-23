
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";

const FIRST_YEAR = 1950;
const LAST_YEAR = 2024;

// Count UFO sightings for each year
function countByYear(sightings) {
  const counts = {};

  for (const sighting of sightings) {
    const year =
      Number(sighting.year) ||
      new Date(sighting.date).getFullYear();

    if (!Number.isInteger(year)) continue;

    counts[year] = (counts[year] || 0) + 1;
  }

  const data = [];

  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    data.push({
      year,
      count: counts[year] || 0,
    });
  }

  return data;
}

// UFO icon at the end of the graph
function UfoDot({ cx, cy, index, lastIndex }) {
  if (index !== lastIndex) {
    return null;
  }

  return (
    <text
      x={cx}
      y={cy}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize="24"
    >
      🛸
    </text>
  );
}

export default function ObservationChart({
  year,
  onYearChange,
  sightings = [],
}) {
  // Recalculate only when the sightings data changes
  const data = useMemo(
    () => countByYear(sightings),
    [sightings]
  );

  // Change the selected year when the graph is clicked
  function handleClick(state) {
    if (!onYearChange || state?.activeLabel == null) {
      return;
    }

    const clickedYear = Number(state.activeLabel);

    if (
      Number.isInteger(clickedYear) &&
      clickedYear >= FIRST_YEAR &&
      clickedYear <= LAST_YEAR
    ) {
      onYearChange(clickedYear);
    }
  }

  return (
    <div
      style={{
        width: "100%",
        height: 300,
        margin: 0,
        padding: 0,
        overflow: "visible",
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          onClick={handleClick}
          margin={{
            top: 15,
            right: 12,
            bottom: 0,
            left: 0,
          }}
        >
          <XAxis
            dataKey="year"
            interval={9}
            tick={{ fontSize: 11 }}
          />

          <YAxis
            width={36}
            tick={{ fontSize: 11 }}
          />

          <Tooltip
            labelFormatter={(value) => `År ${value}`}
          />

          <Area
            type="monotone"
            dataKey="count"
            name="Observationer"
            stroke="#00e5ff"
            fill="#00e5ff"
            fillOpacity={0.2}
            dot={
              <UfoDot
                lastIndex={data.length - 1}
              />
            }
            activeDot={{ r: 5 }}
          />

          {/* Highlight the selected year */}
          {year >= FIRST_YEAR && year <= LAST_YEAR && (
            <ReferenceLine
              x={Number(year)}
              stroke="#c8a6ff"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
