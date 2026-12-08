import { useMemo } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { populationSummary, useDemographyData } from "../lib/demography";
import { LAST_YEAR } from "../lib/period";
import { COLORS } from "../theme";

const AXIS_TICK = { fontSize: 11, fill: COLORS.textMuted };

// [{ year, sightings, bachelorPct }] for every year from the first year with
// education data up to LAST_YEAR. Years without education data get null (a gap).
function yearlyData(sightings, populationRows, years, stateName) {
  const counts = new Map();
  for (const sighting of sightings) {
    const year = Number(sighting.year);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }

  const rows = [];
  for (let year = years[0]; year <= LAST_YEAR; year++) {
    rows.push({
      year,
      sightings: counts.get(year) ?? 0,
      bachelorPct: populationSummary(populationRows, stateName, year)?.bachelorPct ?? null,
    });
  }
  return rows;
}

function formatTooltip(value, name) {
  if (value == null) return ["No data", name];
  return name === "Sightings"
    ? [value.toLocaleString("en-US"), name]
    : [`${value.toFixed(1)}%`, name];
}

// Sightings per year (bars) next to the share with a bachelor's degree or higher (line),
// for the whole US or the selected state. Self-contained, so it can be moved to another tab.
export default function EducationSightings({ sightings = [], stateName = null, year = null }) {
  const { data, error } = useDemographyData();

  const rows = useMemo(
    () => (data ? yearlyData(sightings, data.population, data.years, stateName) : null),
    [data, sightings, stateName]
  );

  if (error) return <p>Could not load education data: {error}</p>;
  if (!rows) return <p>Loading education data…</p>;

  // Mark the selected year when it is inside the chart
  const showMark = year != null && year >= rows[0].year && year <= LAST_YEAR;

  return (
    <div style={{ width: "100%", height: 280 }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 10, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={COLORS.border} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="year" tick={AXIS_TICK} interval={2} />
          <YAxis
            yAxisId="sightings"
            width={44}
            allowDecimals={false}
            tick={AXIS_TICK}
          />
          <YAxis
            yAxisId="education"
            orientation="right"
            width={40}
            unit="%"
            domain={["auto", "auto"]}
            tickFormatter={(v) => Math.round(v)}
            tick={AXIS_TICK}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: COLORS.card,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 8,
            }}
            labelStyle={{ color: COLORS.text, fontWeight: 600 }}
            itemStyle={{ color: COLORS.text }}
            cursor={{ fill: COLORS.raised, opacity: 0.5 }}
            formatter={formatTooltip}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />

          {showMark && (
            <ReferenceLine
              yAxisId="sightings"
              x={year}
              stroke={COLORS.primaryLight}
              strokeDasharray="4 4"
            />
          )}

          <Bar
            yAxisId="sightings"
            dataKey="sightings"
            name="Sightings"
            fill={COLORS.primary}
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
          <Line
            yAxisId="education"
            type="monotone"
            dataKey="bachelorPct"
            name="Bachelor's or higher"
            stroke={COLORS.accent}
            strokeWidth={2}
            dot={{ r: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
