import { Fragment, useMemo, useState } from "react";

import { FROM_COLOR, TO_COLOR } from "../lib/compare";
import { filterByPeriod } from "../lib/period";
import "./ActivityHeatmap.css";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const LABELED_HOURS = [0, 6, 12, 18, 23];

const formatHour = (hour) => `${String(hour).padStart(2, "0")}:00`;

// counts[day][hour], Monday first. Sightings without a time are skipped.
function countByDayAndHour(sightings) {
  const counts = DAYS.map(() => HOURS.map(() => 0));

  for (const { date, hh } of sightings) {
    if (!Number.isInteger(hh) || hh < 0 || hh > 23) continue;

    // YYYY-MM-DD is parsed as UTC, so read the weekday in UTC too
    const weekday = new Date(date).getUTCDay();
    if (Number.isNaN(weekday)) continue;

    counts[(weekday + 6) % 7][hh]++;
  }

  return counts;
}

const DEFAULT_COLOR = "var(--color-accent)";
// First compared year purple, second amber, as in the other charts
const COMPARE_COLORS = [FROM_COLOR, TO_COLOR];
// Cells use a bright, saturated purple so it stands out like the amber
const COMPARE_CELL_COLORS = ["var(--color-primary-vivid)", TO_COLOR];

function cellColor(count, max, color = DEFAULT_COLOR) {
  if (count === 0) return "var(--color-card)";
  // Start at 8% so a single sighting differs from none
  const percent = 8 + (count / max) * 92;
  return `color-mix(in srgb, ${color} ${percent}%, var(--color-card))`;
}

function cellText({ day, hour, count }) {
  return `${DAYS[day]} ${formatHour(hour)}–${formatHour((hour + 1) % 24)}: ${count.toLocaleString("en-US")} ${
    count === 1 ? "sighting" : "sightings"
  }`;
}

function findPeak(counts) {
  let peak = { day: 0, hour: 0, count: 0 };
  counts.forEach((hours, day) =>
    hours.forEach((count, hour) => {
      if (count > peak.count) peak = { day, hour, count };
    })
  );
  return peak;
}

// Weekday × hour grid. max sets the colour scale, so two grids can share it.
function HeatmapGrid({ counts, max, label, onHover, color = DEFAULT_COLOR }) {
  return (
    <div
      className="activity-heatmap-grid"
      role="img"
      aria-label={label}
      onMouseLeave={() => onHover(null)}
    >
      {counts.map((hours, day) => (
        <Fragment key={DAYS[day]}>
          <span className="activity-heatmap-day">{DAYS[day]}</span>

          {hours.map((count, hour) => (
            <div
              key={hour}
              className="activity-heatmap-cell"
              style={{ backgroundColor: cellColor(count, max, color) }}
              onMouseEnter={() => onHover({ day, hour })}
            />
          ))}
        </Fragment>
      ))}

      {LABELED_HOURS.map((hour) => (
        <span
          key={hour}
          className="activity-heatmap-hour"
          // Column 1 holds the weekdays; the last label ends at the right edge
          style={
            hour === 23
              ? { gridColumn: "22 / span 4", textAlign: "right" }
              : { gridColumn: `${hour + 2} / span 4` }
          }
        >
          {formatHour(hour)}
        </span>
      ))}
    </div>
  );
}

// One scale bar per colour; compare shows both years' colours on the same scale.
function Legend({ max, colors = [DEFAULT_COLOR] }) {
  return (
    <div className="activity-heatmap-legend" aria-hidden="true">
      <span>0</span>
      <div className="activity-heatmap-scales">
        {colors.map((color) => (
          <div
            key={color}
            className="activity-heatmap-scale"
            style={{ background: `linear-gradient(to right, var(--color-card), ${color})` }}
          />
        ))}
      </div>
      <span>{max.toLocaleString("en-US")}</span>
    </div>
  );
}

// Two years with the same colour scale, so equal colours mean equal counts.
function CompareHeatmaps({ sightings, compare }) {
  const [hovered, setHovered] = useState(null);

  const years = useMemo(
    () =>
      [compare.from, compare.to].map((year) => {
        const counts = countByDayAndHour(filterByPeriod(sightings, year));
        return { year, counts, peak: findPeak(counts) };
      }),
    [sightings, compare.from, compare.to]
  );
  const max = Math.max(...years.map((y) => y.peak.count));

  if (max === 0) {
    return <p>No sightings with a known time in {compare.from} or {compare.to}.</p>;
  }

  return (
    <div className="activity-heatmap">
      <p className="activity-heatmap-info">
        {hovered
          ? years
              .map(({ year, counts }) => `${year}: ${counts[hovered.day][hovered.hour]}`)
              .join(" · ") + ` (${DAYS[hovered.day]} ${formatHour(hovered.hour)})`
          : "Hover a cell to compare the two years."}
      </p>

      {years.map(({ year, counts, peak }, i) => (
        <div className="activity-heatmap-year" key={i}>
          <h3 style={{ color: COMPARE_COLORS[i] }}>{year}</h3>
          <HeatmapGrid
            counts={counts}
            max={max}
            color={COMPARE_CELL_COLORS[i]}
            label={`Sightings by weekday and hour in ${year}. Peak: ${cellText(peak)}`}
            onHover={setHovered}
          />
        </div>
      ))}

      <Legend max={max} colors={COMPARE_CELL_COLORS} />
    </div>
  );
}

// Sightings by weekday and hour, for one year or the whole period (year = null).
// With compare = { from, to } both years are shown.
export default function ActivityHeatmap({ sightings = [], year = null, compare = null }) {
  if (compare) return <CompareHeatmaps sightings={sightings} compare={compare} />;
  return <SingleHeatmap sightings={sightings} year={year} />;
}

function SingleHeatmap({ sightings, year }) {
  // Cell under the mouse: { day, hour } or null
  const [hovered, setHovered] = useState(null);

  const { counts, peak } = useMemo(() => {
    const counts = countByDayAndHour(filterByPeriod(sightings, year));
    return { counts, peak: findPeak(counts) };
  }, [sightings, year]);

  if (peak.count === 0) {
    return <p>No sightings with a known time{year == null ? "" : ` in ${year}`}.</p>;
  }

  return (
    <div className="activity-heatmap">
      <p className="activity-heatmap-info">
        {hovered
          ? cellText({ ...hovered, count: counts[hovered.day][hovered.hour] })
          : `Peak: ${cellText(peak)}`}
      </p>

      <HeatmapGrid
        counts={counts}
        max={peak.count}
        label={`Sightings by weekday and hour. Peak: ${cellText(peak)}`}
        onHover={setHovered}
      />

      <Legend max={peak.count} />
    </div>
  );
}
