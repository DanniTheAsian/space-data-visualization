
import { FROM_COLOR, TO_COLOR } from "../lib/compare";
import { LAST_YEAR } from "../lib/period";
import { COLORS } from "../theme";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const FIRST_YEAR = 1950;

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

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Count UFO sightings for each month of one year (dates are YYYY-MM-DD)
function countByMonth(sightings, year) {
  const data = MONTHS.map((month) => ({ month, count: 0 }));

  for (const sighting of sightings) {
    if (Number(sighting.year) !== Number(year)) continue;

    const month = Number(String(sighting.date).slice(5, 7));
    if (month >= 1 && month <= 12) data[month - 1].count++;
  }

  return data;
}

// Two years month by month: [{ month, from, to }]
function compareByMonth(sightings, compare) {
  const from = countByMonth(sightings, compare.from);
  const to = countByMonth(sightings, compare.to);
  return from.map(({ month, count }, i) => ({ month, from: count, to: to[i].count }));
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

// Shows months when a year is given, otherwise all years.
// With compare = { from, to } both years are shown month by month.
export default function ObservationChart({
  year,
  compare = null,
  onYearChange,
  sightings = [],
}) {
  const showMonths = year != null || compare != null;

  // Recalculate only when the sightings data or year changes
  const data = useMemo(() => {
    if (compare) return compareByMonth(sightings, compare);
    return year != null ? countByMonth(sightings, year) : countByYear(sightings);
  }, [sightings, year, compare]);

  // Select a year when the yearly graph is clicked
  function handleClick(state) {
    if (showMonths || !onYearChange || state?.activeLabel == null) {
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
            dataKey={showMonths ? "month" : "year"}
            interval={showMonths ? 0 : 9}
            tick={{ fontSize: 11 }}
          />

          <YAxis
            width={44}
            allowDecimals={false}
            tick={{ fontSize: 11 }}
          />

          <Tooltip
            contentStyle={{
              backgroundColor: COLORS.card,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 8,
            }}
            labelStyle={{ color: COLORS.text, fontWeight: 600 }}
            itemStyle={{ color: COLORS.text }}
            labelFormatter={(value) =>
              compare ? value : showMonths ? `${value} ${year}` : `År ${value}`
            }
          />

          {compare ? (
            <>
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey="from"
                name={String(compare.from)}
                stroke={FROM_COLOR}
                fill={FROM_COLOR}
                fillOpacity={0.15}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="to"
                name={String(compare.to)}
                stroke={TO_COLOR}
                fill={TO_COLOR}
                fillOpacity={0.15}
                isAnimationActive={false}
              />
            </>
          ) : (
          <Area
            type="monotone"
            dataKey="count"
            name="Observationer"
            stroke={COLORS.accent}
            fill={COLORS.accent}
            fillOpacity={0.2}
            dot={
              <UfoDot
                lastIndex={data.length - 1}
              />
            }
            activeDot={{ r: 5 }}
          />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
