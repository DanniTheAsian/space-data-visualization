// Shared by the Events tab's sightings chart and the sky events timeline,
// so both show the same events and the same selected event.
import skyEvents from "../data/skyEvents.json";

// Years spanned by the sky events timeline (and the chart above it)
export const SKY_FIRST_YEAR = 1993;
export const SKY_LAST_YEAR = 2025;

export const reportingEvent = skyEvents.find((event) => event.kind === "reporting");

// "2004-10-31" -> 2004.83, the position of a date on a year axis
export function toFractionalYear(date) {
  const [year, month = 1, day = 1] = date.split("-").map(Number);
  return year + (month - 1) / 12 + (day - 1) / 365;
}

// Events of one view ("peaks" or "media"), without the reporting change
export function eventsForMode(mode) {
  return skyEvents.filter(
    (event) =>
      event.kind !== "reporting" &&
      (mode === "peaks" ? event.peakRank != null : event.media)
  );
}

// Everything marked in a view: the reporting change and its events
export function visibleEventsForMode(mode) {
  return [reportingEvent, ...eventsForMode(mode)];
}

// The event the card shows: a clicked event stays selected while its year is
// shown; otherwise the first event in the current year.
export function findActiveEvent(mode, selectedId, year) {
  const visible = visibleEventsForMode(mode);
  const selected = visible.find((event) => event.id === selectedId);
  return (
    (selected && selected.year === Number(year) && selected) ||
    visible.find((event) => event.year === Number(year)) ||
    null
  );
}

// Two views of the same curated list, chosen at the top of the Events tab.
// The view decides which events the sightings chart and the timeline show.
export const SKY_EVENT_MODES = [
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
