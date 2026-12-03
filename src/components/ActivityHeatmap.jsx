import { Fragment, useMemo, useState } from "react";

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

function cellColor(count, max) {
  if (count === 0) return "var(--color-card)";
  // Start at 8% so a single sighting differs from none
  const percent = 8 + (count / max) * 92;
  return `color-mix(in srgb, var(--color-accent) ${percent}%, var(--color-card))`;
}

function cellText({ day, hour, count }) {
  return `${DAYS[day]} ${formatHour(hour)}–${formatHour((hour + 1) % 24)}: ${count.toLocaleString("en-US")} ${
    count === 1 ? "sighting" : "sightings"
  }`;
}

// Sightings by weekday and hour, for one year or the whole period (year = null).
export default function ActivityHeatmap({ sightings = [], year = null }) {
  // Cell under the mouse: { day, hour } or null
  const [hovered, setHovered] = useState(null);

  const { counts, peak } = useMemo(() => {
    const counts = countByDayAndHour(filterByPeriod(sightings, year));
    let peak = { day: 0, hour: 0, count: 0 };

    counts.forEach((hours, day) =>
      hours.forEach((count, hour) => {
        if (count > peak.count) peak = { day, hour, count };
      })
    );

    return { counts, peak };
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

      <div
        className="activity-heatmap-grid"
        role="img"
        aria-label={`Sightings by weekday and hour. Peak: ${cellText(peak)}`}
        onMouseLeave={() => setHovered(null)}
      >
        {counts.map((hours, day) => (
          <Fragment key={DAYS[day]}>
            <span className="activity-heatmap-day">{DAYS[day]}</span>

            {hours.map((count, hour) => (
              <div
                key={hour}
                className="activity-heatmap-cell"
                style={{ backgroundColor: cellColor(count, peak.count) }}
                onMouseEnter={() => setHovered({ day, hour })}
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

      <div className="activity-heatmap-legend" aria-hidden="true">
        <span>0</span>
        <div className="activity-heatmap-scale" />
        <span>{peak.count.toLocaleString("en-US")}</span>
      </div>
    </div>
  );
}
