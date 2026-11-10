
import { useMemo } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

const SHAPE_COLORS = {
  fireball: "#ff7a1a",
  light: "#fff27a",
  triangle: "#39ff14",
  disk: "#00e5ff",
  circle: "#ff4fd8",
};

export default function ShapeChart({ sightings = [], year }) {

  const chartData = useMemo(() => {
    const counts = {};

    sightings
      .filter((sighting) => {
        const sightingYear = Number(
          sighting.year ?? new Date(sighting.date).getFullYear()
        );

        return year == null || sightingYear === Number(year);
      })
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

  return (
    <div style={{ width: "100%", height: 350 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 10, left: 0, bottom: 40 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#333"
            vertical={false}
          />

          <XAxis
            dataKey="shape"
            stroke="#aaa"
            angle={-45}
            textAnchor="end"
            interval={0}
            tick={{ fontSize: 11 }}
          />

          <YAxis
            stroke="#aaa"
            tick={{ fontSize: 11 }}
            allowDecimals={false}
          />

          <Tooltip
            contentStyle={{
              backgroundColor: "#151923",
              border: "1px solid #333",
              borderRadius: 8,
              color: "#fff",
            }}
          />

          <Bar
            dataKey="count"
            name="Observations"
            radius={[4, 4, 0, 0]}
          >
            {chartData.map((entry) => (
              <Cell
                key={entry.shape}
                fill={SHAPE_COLORS[entry.shape] || "#cccccc"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
