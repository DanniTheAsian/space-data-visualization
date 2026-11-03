import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import sightings from "../data/sightings";

const countsByYear = sightings.reduce((acc, sighting) => {
  const year = new Date(sighting.date).getFullYear();

  if (Number.isNaN(year)) {
    return acc;
  }

  acc[year] = (acc[year] || 0) + 1;

  return acc;
}, {});

const data = [];

for (let year = 1995; year <= 2024; year++) {
  data.push({
    year,
    count: countsByYear[year] || 0,
  });
}


function UfoDot({ cx, cy, index }) {
  if (index !== data.length - 1) {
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

export default function ObservationChart() {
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
            dot={<UfoDot />}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}