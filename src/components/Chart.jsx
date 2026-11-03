import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const data = [
  { year: 2020, count: 12 },
  { year: 2021, count: 18 },
  { year: 2022, count: 25 },
  { year: 2023, count: 15 },
  { year: 2024, count: 30 },
];

function UfoDot(props) {
  const { cx, cy, index } = props;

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
            stroke="#8884d8"
            fill="#8884d8"
            fillOpacity={0.25}
            dot={<UfoDot />}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}