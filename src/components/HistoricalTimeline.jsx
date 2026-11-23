import { useState } from "react";
import culturalEvents from "../data/culturalEvents.json";
import "./HistoricalTimeline.css";

// A view changes which cards appear — not the year used by the map.
const VIEWS = [
  { id: "all", label: "All" },
  { id: "ufo_history", label: "UFO history" },
  { id: "popular_culture", label: "Popular culture" },
];

const CATEGORY_LABELS = {
  film: "Film",
  tv: "TV",
  book: "Book",
  media: "Media",
  famous_sighting: "UFO sighting",
  government: "Government",
  place: "Location",
};

const CATEGORY_ICONS = {
  film: "🎬",
  tv: "📺",
  book: "📚",
  media: "📰",
  famous_sighting: "🛸",
  government: "🏛️",
  place: "📍",
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function formatDate(date, year) {
  if (!date) return String(year);
  const [knownYear, month, day] = date.split("-").map(Number);
  if (!month || month < 1 || month > 12) return String(knownYear);
  return day
    ? `${day} ${MONTHS[month - 1]} ${knownYear}`
    : `${MONTHS[month - 1]} ${knownYear}`;
}

export default function HistoricalTimeline({ year }) {
  const [view, setView] = useState("all");

  const eventsThisYear = culturalEvents.filter(
    (event) => Number(event.year) === Number(year)
  );

  const filteredEvents = eventsThisYear
    .filter((event) => view === "all" || event.viewGroup === view)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  return (
    <section className="historical-timeline" aria-label={`Historical events in ${year}`}>
      <div className="historical-timeline__heading">
        <div>
          <span className="historical-timeline__eyebrow">
            Historical &amp; cultural events
          </span>
          <h3>Events in {year}</h3>
        </div>
        <span className="historical-timeline__count">
          {filteredEvents.length} events
        </span>
      </div>

      <div className="historical-timeline__views" role="group" aria-label="Choose historical event category">
        {VIEWS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`historical-timeline__view ${view === option.id ? "is-active" : ""}`}
            onClick={() => setView(option.id)}
            aria-pressed={view === option.id}
          >
            {option.label}
          </button>
        ))}
      </div>

      {filteredEvents.length === 0 ? (
        <p className="historical-timeline__empty">
          No curated {view === "all" ? "events" : view === "ufo_history" ? "UFO-history events" : "popular-culture events"} in {year}.
          This does not mean that nothing happened in that year.
        </p>
      ) : (
        <ol className="historical-timeline__list">
          {filteredEvents.map((event) => (
            <li
              className="historical-timeline__item"
              key={`${event.year}-${event.category}-${event.title}`}
            >
              <span className="historical-timeline__dot" aria-hidden="true" />
              <article className="historical-timeline__card">
                <div className="historical-timeline__meta">
                  <span>
                    {CATEGORY_ICONS[event.category] || "✨"} {CATEGORY_LABELS[event.category] || event.category}
                  </span>
                  <time dateTime={event.date || String(event.year)}>
                    {formatDate(event.date, event.year)}
                  </time>
                </div>
                <strong>{event.title}</strong>
                <p>{event.description}</p>
                {event.location && (
                  <small className="historical-timeline__location">
                    📍 {event.location}
                  </small>
                )}
                {event.sourceUrl && (
                  <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Source ↗
                  </a>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}

      <p className="historical-timeline__footnote">
        A curated selection, not a complete catalog. Events coinciding with sighting reports
        do not establish causation.
      </p>
    </section>
  );
}
