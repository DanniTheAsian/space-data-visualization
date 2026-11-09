
import { useEffect, useMemo, useState } from "react";

import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ObservationChart() {
  const [sightings, setSightings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load NUFORC data
  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      try {
        const response = await fetch(
          "/data/nuforc-results.json",
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        const results = Array.isArray(data)
          ? data
          : data.results ?? [];

        if (!Array.isArray(results)) {
          throw new Error("Invalid NUFORC data format");
        }

        setSightings(results);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("NUFORC loading error:", err);
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => controller.abort();
  }, []);

  // Count sightings per year
  const data = useMemo(() => {
    if (!sightings.length) return [];

    const countsByYear = {};

    sightings.forEach((sighting) => {
      const date = String(sighting.occurredAt ?? "");
      const match = date.match(/\b(?:19|20)\d{2}\b/);

      if (!match) return;

      const year = Number(match[0]);

      if (year < 1910 || year > 2025) return;

      countsByYear[year] = (countsByYear[year] ?? 0) + 1;
    });

    const result = [];

    for (let year = 1910; year <= 2025; year++) {
      result.push({
        year,
        count: countsByYear[year] ?? 0,
      });
    }

    return result;
  }, [sightings]);

  // UFO icon on the last point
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

  if (loading) {
    return <p>Loading observation data...</p>;
  }

  if (error) {
    return <p>Error: {error}</p>;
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
      <h3>UFO Sightings Over Time</h3>

      <ResponsiveContainer width="100%" height="90%">
        <AreaChart
          data={data}
          margin={{
            top: 20,
            right: 35,
            bottom: 0,
            left: 0,
          }}
        >
          <XAxis
            dataKey="year"
            tick={{ fill: "#aaa", fontSize: 11 }}
          />

          <YAxis
            width={45}
            tick={{ fill: "#aaa", fontSize: 11 }}
          />

          <Tooltip
            formatter={(value) => [
              value.toLocaleString(),
              "Sightings",
            ]}
            labelFormatter={(year) => `Year: ${year}`}
          />

          <Area
            type="monotone"
            dataKey="count"
            stroke="#00e5ff"
            strokeWidth={2}
            fill="#00e5ff"
            fillOpacity={0.2}
            dot={<UfoDot />}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
