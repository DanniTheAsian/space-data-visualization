// Shown in the Events tab (Event.jsx).
// Events live in src/data/skyEvents.json.

import {
  SKY_FIRST_YEAR,
  SKY_LAST_YEAR,
  eventsForMode,
  findActiveEvent,
  reportingEvent,
  toFractionalYear,
} from "../lib/skyEvents";
import "./SkyEventsTimeline.css";

// Two views of the same curated list. Clicking an event calls onYearChange,
// so the map, the observations chart and the other views follow the same year.
const MODES = [
  {
    id: "peaks",
    label: "Biggest peaks",
    title: "Biggest peaks",
    subtitle:
      "Nights with the most extra UFO reports in the US compared with a normal day. What was in the sky at the same time is not proof of the cause.",
  },
  {
    id: "media",
    label: "Sky phenomena & media stories",
    title: "Sky phenomena and media stories",
    subtitle:
      "Selected episodes where Americans saw something in the sky, and how much UFO reports rose at the same time. Coinciding in time is not evidence of a connection.",
  },
];

const FIRST_YEAR = SKY_FIRST_YEAR;
const LAST_YEAR = SKY_LAST_YEAR;
const WIDTH = 360;
const LEFT = 30;
const RIGHT = 10;
const MAX_EXCESS = 300;

function xScale(value) {
  return LEFT + ((value - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR)) * (WIDTH - LEFT - RIGHT);
}

const YEAR_TICKS = [1995, 2000, 2005, 2010, 2015, 2020, 2025];

function activate(handler) {
  return (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handler();
    }
  };
}

// mode, selectedId and the setters come from the Events tab, which shares them
// with the sightings chart above the timeline.
export default function SkyEventsTimeline({
  year,
  mode,
  onModeChange,
  selectedId,
  onChoose,
}) {
  const modeInfo = MODES.find((option) => option.id === mode);
  const reporting = reportingEvent;
  const events = eventsForMode(mode);
  const listEvents =
    mode === "peaks"
      ? [...events].sort((a, b) => a.peakRank - b.peakRank)
      : [reporting, ...events].sort((a, b) => a.date.localeCompare(b.date));

  const activeEvent = findActiveEvent(mode, selectedId, year);
  const choose = onChoose;

  const height = mode === "peaks" ? 170 : 92;
  const baseline = mode === "peaks" ? height - 22 : 42;
  const yScale = (value) => baseline - (value / MAX_EXCESS) * (baseline - 14);
  const selectedX = xScale(Number(year) + 0.5);
  const yearInRange = Number(year) >= FIRST_YEAR && Number(year) <= LAST_YEAR;

  return (
    <section className="sky-events" aria-label={modeInfo.title}>
      <span className="sky-events__eyebrow">Sky events</span>
      <h3>{modeInfo.title}</h3>
      <p className="sky-events__subtitle">{modeInfo.subtitle}</p>

      <div className="sky-events__views" role="group" aria-label="Choose sky events view">
        {MODES.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`sky-events__view ${mode === option.id ? "is-active" : ""}`}
            onClick={() => onModeChange(option.id)}
            aria-pressed={mode === option.id}
          >
            {option.label}
          </button>
        ))}
      </div>

      <svg
        className="sky-events__chart"
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label={`${modeInfo.title}, ${FIRST_YEAR}–${LAST_YEAR}`}
      >
        {mode === "peaks" &&
          [100, 200, 300].map((value) => (
            <g key={value}>
              <line className="sky-events__grid" x1={LEFT} x2={WIDTH - RIGHT} y1={yScale(value)} y2={yScale(value)} />
              <text className="sky-events__tick" x={LEFT - 4} y={yScale(value) + 3} textAnchor="end">{value}</text>
            </g>
          ))}

        <line className="sky-events__axis" x1={LEFT} x2={WIDTH - RIGHT} y1={baseline} y2={baseline} />
        {YEAR_TICKS.map((tick) => (
          <text key={tick} className="sky-events__tick" x={xScale(tick)} y={baseline + 14} textAnchor="middle">
            {tick}
          </text>
        ))}

        {yearInRange && (
          <line className="sky-events__current" x1={selectedX} x2={selectedX} y1={6} y2={baseline} />
        )}

        <g
          className="sky-events__reporting"
          role="button"
          tabIndex={0}
          aria-label={`${reporting.title}, ${reporting.dateLabel}`}
          onClick={() => choose(reporting)}
          onKeyDown={activate(() => choose(reporting))}
        >
          <line x1={xScale(1995)} x2={xScale(1995)} y1={6} y2={baseline} />
          <text x={xScale(1995) + 4} y={14}>NUFORC online</text>
        </g>

        {events.map((event) => {
          const cx = xScale(toFractionalYear(event.date));
          const isActive = activeEvent?.id === event.id;
          const cy = mode === "peaks" ? yScale(event.excess) : baseline;
          return (
            <g
              key={event.id}
              className={`sky-events__point ${isActive ? "is-active" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={`${event.title}, ${event.dateLabel}`}
              onClick={() => choose(event)}
              onKeyDown={activate(() => choose(event))}
            >
              {mode === "peaks" && <line className="sky-events__stem" x1={cx} x2={cx} y1={baseline} y2={cy} />}
              {mode === "media" && event.endDate && (
                <rect
                  className="sky-events__period"
                  x={cx}
                  y={baseline - 5}
                  width={xScale(toFractionalYear(event.endDate)) - cx}
                  height={10}
                  rx={3}
                />
              )}
              <circle cx={cx} cy={cy} r={isActive ? 7 : 5.5} />
              {mode === "peaks" && (
                <text className="sky-events__rank" x={cx} y={cy - 10} textAnchor="middle">
                  {event.peakRank}
                </text>
              )}
            </g>
          );
        })}

        {mode === "peaks" && (
          <text className="sky-events__tick" x={WIDTH - RIGHT} y={8} textAnchor="end">
            Extra reports vs. a normal day
          </text>
        )}
      </svg>

      <div className="sky-events__list">
        {listEvents.map((event) => (
          <button
            key={event.id}
            type="button"
            className={`sky-events__chip ${activeEvent?.id === event.id ? "is-active" : ""}`}
            onClick={() => choose(event)}
          >
            {mode === "peaks" ? `${event.peakRank}. ` : ""}
            {event.title}
          </button>
        ))}
      </div>

      {activeEvent ? (
        <article className="sky-events__card">
          <div className="sky-events__meta">
            <time dateTime={activeEvent.date}>{activeEvent.dateLabel}</time>
            <span className="sky-events__tag">{activeEvent.tag}</span>
          </div>
          <strong>{activeEvent.title}</strong>
          <p>{activeEvent.description}</p>
          <p className="sky-events__reports">NUFORC data: {activeEvent.reports}</p>
          {activeEvent.sourceUrl && (
            <a href={activeEvent.sourceUrl} target="_blank" rel="noopener noreferrer">
              Source ↗
            </a>
          )}
        </article>
      ) : (
        <p className="sky-events__empty">
          No event in this view for {year}. Click a point to jump to its year on the map and chart.
        </p>
      )}

      <p className="sky-events__footnote">
        A normal day is the median of the days two weeks before and after, leaving out the two nearest
        days on each side. 3–5 July, 31 Dec–1 Jan and the 1st and 15th of each month are excluded from
        the ranking. Counts are US reports in the NUFORC data.
      </p>
    </section>
  );
}
