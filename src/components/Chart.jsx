import { useMemo } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const FIRST_YEAR = 1995;
const LAST_YEAR = 2024;

// Tæller observationer per år og laver dataene til grafen
function countByYear(sightings) {
  const counts = {};

  for (const s of sightings) {
    counts[s.year] = (counts[s.year] || 0) + 1;
  }

  const data = [];
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    data.push({ year, count: counts[year] || 0 });
  }
  return data;
}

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

export default function ObservationChart({ sightings }) {
  // Tælles kun igen, når selve dataene ændrer sig – ikke når slideren flyttes
  const data = useMemo(() => countByYear(sightings), [sightings]);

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
          margin={{
            top: 15,
            right: 35,
            bottom: 0,
            left: 0,
          }}
        >
          <XAxis dataKey="year" />
          <YAxis width={40} />
          <Tooltip />

          <Area
            type="monotone"
            dataKey="count"
            stroke="#00e5ff"
            fill="#00e5ff"
            fillOpacity={0.2}
            dot={<UfoDot lastIndex={data.length - 1} />}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}