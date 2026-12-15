import { useState } from "react";

import { SKY_EVENT_MODES, findActiveEvent, visibleEventsForMode } from "../lib/skyEvents";
import EventSightingsChart from "./EventSightingsChart";
import SkyEventsTimeline from "./SkyEventsTimeline";

// Events tab: sightings over the years with the sky events marked on them,
// and the sky events timeline. Both share the view and the selected event.
// year = null means all years: no year is marked and no event is selected.
export default function Events({ sightings = [], year = null, onYearChange }) {
  const [mode, setMode] = useState("peaks");
  const [selectedId, setSelectedId] = useState(null);

  const events = visibleEventsForMode(mode);
  const activeEvent = year == null ? null : findActiveEvent(mode, selectedId, year);

  // Picking an event selects it in both places and moves to its year
  function choose(event) {
    setSelectedId(event.id);
    onYearChange?.(event.year);
  }

  return (
    <>
      <h2>
        <span className="header-year">{year ?? "All years"}</span> - Events
      </h2>
      <p style={{ fontSize: 12 }}>
        Events in UFO history and popular culture, and what was in the sky when
        UFO reports peaked.
      </p>

      {/* The view applies to both the chart and the timeline below */}
      <div className="sky-events__views" role="group" aria-label="Choose events view">
        {SKY_EVENT_MODES.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`sky-events__view ${mode === option.id ? "is-active" : ""}`}
            onClick={() => setMode(option.id)}
            aria-pressed={mode === option.id}
          >
            {option.label}
          </button>
        ))}
      </div>

      <h2>Sightings Over Time</h2>
      <p style={{ fontSize: 12 }}>
        Reported UFO sightings per year. The purple dots are the sky events
        below, placed on the date they happened.
      </p>
      <EventSightingsChart
        sightings={sightings}
        year={year}
        events={events}
        activeEvent={activeEvent}
        onChoose={choose}
        onYearChange={onYearChange}
      />

      {/*<HistoricalTimeline year={year} />*/}

      <SkyEventsTimeline
        year={year}
        mode={mode}
        activeEvent={activeEvent}
        onChoose={choose}
      />
    </>
  );
}
