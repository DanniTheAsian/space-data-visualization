import SkyEventsTimeline from "./SkyEventsTimeline";

// Events tab: curated events and sky phenomena for the shown year.
export default function Events({ year, onYearChange }) {
  return (
    <>
      <h2>Events / {year}</h2>
      <p style={{ fontSize: 12 }}>
        Events in UFO history and popular culture, and what was in the sky when
        UFO reports peaked.
      </p>

      {/*<HistoricalTimeline year={year} />*/}

      <SkyEventsTimeline year={year} onYearChange={onYearChange} />
    </>
  );
}
