import {
  Area, AreaChart, ResponsiveContainer, Tooltip,
  XAxis, YAxis, ReferenceLine,
} from "recharts";

import sightings from "../data/sightings";

// Keep this range aligned with YearSlider.jsx (1950–2014).
const MIN_YEAR = 1950;
const MAX_YEAR = 2014;

const countsByYear = sightings.reduce((acc, sighting) => {
  const year = new Date(sighting.date).getFullYear();
  if (!Number.isNaN(year)) acc[year] = (acc[year] || 0) + 1;
  return acc;
}, {});

const data = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, index) => {
  const year = MIN_YEAR + index;
  return { year, count: countsByYear[year] || 0 };
});

export default function ObservationChart({ year, onYearChange }) {
  function handleClick(state) {
    if (!onYearChange || state?.activeLabel == null) return;
    const clickedYear = Number(state.activeLabel);
    if (Number.isInteger(clickedYear)) onYearChange(clickedYear);
  }

  return (
    <div style={{ width: "100%", height: 240, margin: 0, padding: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          onClick={handleClick}
          margin={{ top: 15, right: 12, bottom: 0, left: 0 }}
        >
          <XAxis dataKey="year" interval={9} tick={{ fontSize: 11 }} />
          <YAxis width={36} tick={{ fontSize: 11 }} />
          <Tooltip labelFormatter={(value) => `År ${value}`} />
          <Area
            type="monotone"
            dataKey="count"
            name="Observationer"
            stroke="#00e5ff"
            fill="#00e5ff"
            fillOpacity={0.18}
            dot={false}
            activeDot={{ r: 5 }}
          />
          {year >= MIN_YEAR && year <= MAX_YEAR && (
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
