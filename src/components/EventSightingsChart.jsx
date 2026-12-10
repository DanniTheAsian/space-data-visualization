// Sightings per year in the Events tab, with the sky events marked on the line.
// Uses the same years and the same date positions as the sky events timeline
// below it, so a marker sits straight above its point in the timeline.
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { LAST_YEAR } from "../lib/period";
import { SKY_FIRST_YEAR, SKY_LAST_YEAR, toFractionalYear } from "../lib/skyEvents";
import { COLORS } from "../theme";

const YEAR_TICKS = [1995, 2000, 2005, 2010, 2015, 2020, 2025];

// One point per year, placed mid-year: [{ x, year, count }]
function countByYear(sightings) {
  const counts = {};
  for (const sighting of sightings) {
    const year = Number(sighting.year);
    if (year >= SKY_FIRST_YEAR && year <= LAST_YEAR) {
      counts[year] = (counts[year] || 0) + 1;
    }
  }

  const data = [];
  for (let year = SKY_FIRST_YEAR; year <= LAST_YEAR; year++) {
    data.push({ x: year + 0.5, year, count: counts[year] || 0 });
  }
  return data;
}

// Height of the line at x, between the two yearly points around it
function countAt(data, x) {
  if (x <= data[0].x) return data[0].count;
  for (let i = 1; i < data.length; i++) {
    const a = data[i - 1];
    const b = data[i];
    if (x <= b.x) return a.count + ((x - a.x) / (b.x - a.x)) * (b.count - a.count);
  }
  return data[data.length - 1].count;
}

function activate(handler) {
  return (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handler();
    }
  };
}

export default function EventSightingsChart({
  sightings = [],
  year,
  events,
  activeEvent,
  onChoose,
  onYearChange,
}) {
  const data = useMemo(() => countByYear(sightings), [sightings]);
  const yearInRange = Number(year) >= SKY_FIRST_YEAR && Number(year) <= LAST_YEAR;

  // Clicking the line picks that year
  function handleClick(state) {
    const clicked = Math.floor(Number(state?.activeLabel));
    if (onYearChange && clicked >= SKY_FIRST_YEAR && clicked <= LAST_YEAR) {
      onYearChange(clicked);
    }
  }

  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} onClick={handleClick} margin={{ top: 15, right: 12, bottom: 0, left: 0 }}>
          <XAxis
            type="number"
            dataKey="x"
            domain={[SKY_FIRST_YEAR, SKY_LAST_YEAR]}
            ticks={YEAR_TICKS}
            tick={{ fontSize: 11 }}
            allowDataOverflow
          />
          <YAxis width={44} allowDecimals={false} tick={{ fontSize: 11 }} />

          <Tooltip
            contentStyle={{
              backgroundColor: COLORS.card,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 8,
            }}
            labelStyle={{ color: COLORS.text, fontWeight: 600 }}
            itemStyle={{ color: COLORS.text }}
            labelFormatter={(x) => `Year ${Math.floor(x)}`}
          />

          <Area
            type="monotone"
            dataKey="count"
            name="Sightings"
            stroke={COLORS.accent}
            fill={COLORS.accent}
            fillOpacity={0.2}
            isAnimationActive={false}
          />

          {/* Selected year: same dashed line as in the timeline */}
          {yearInRange && (
            <ReferenceLine
              x={Number(year) + 0.5}
              stroke="#b19aff"
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />
          )}

          {events.map((event) => {
            const x = toFractionalYear(event.date);
            const isActive = activeEvent?.id === event.id;
            return (
              <ReferenceDot
                key={event.id}
                x={x}
                y={countAt(data, x)}
                shape={({ cx, cy }) => (
                  <g
                    className={`sky-events__point ${isActive ? "is-active" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${event.title}, ${event.dateLabel}`}
                    onClick={(e) => {
                      // Not also a click on the line underneath
                      e.stopPropagation();
                      onChoose(event);
                    }}
                    onKeyDown={activate(() => onChoose(event))}
                  >
                    <title>{`${event.title} (${event.dateLabel})`}</title>
                    <circle cx={cx} cy={cy} r={isActive ? 7 : 5} />
                  </g>
                )}
              />
            );
          })}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
