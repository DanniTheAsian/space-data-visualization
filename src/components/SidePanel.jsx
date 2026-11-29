
import ObservationChart from "./Chart";
import HistoricalTimeline from "./HistoricalTimeline";
import ShapeChart from "./ShapeChart";
import WordCloud from "./WordCloud";

const DEFAULT_VIEWS = {
  observations: true,
  shapes: true,
  wordcloud: true,
  timeline: true,
};

export default function SidePanel({
  sightings,
  year,
  sighting,
  onClose,
  onYearChange,
  views = DEFAULT_VIEWS,
}) {
  // Show details when a UFO sighting is selected
  if (sighting) {
    const date = sighting.occurredAt ?? sighting.date;
    const description = sighting.summary ?? sighting.comment;

    return (
      <div className="sighting-details">
        <button type="button" onClick={onClose}>
          ← Back to visualizations
        </button>

        <h2>
          {sighting.city}, {sighting.state}
        </h2>

        <p>
          {date} · {sighting.shape}
        </p>

        {sighting.image && (
          <img
            src={sighting.image}
            alt="UFO sighting"
          />
        )}

        <h3>Witness Description</h3>
        <p>{description}</p>
      </div>
    );
  }

  const hasVisibleViews = Object.values(views).some(Boolean);

  return (
    <div className="side-panel">
      <h2>UFO Sightings in {year}</h2>

      <p>
        Click on a UFO marker on the map to explore
        the witness report.
      </p>

      {views.observations && (
        <ObservationChart
          sightings={sightings}
          year={year}
          onYearChange={onYearChange}
        />
      )}

      {views.shapes && (
        <ShapeChart
          year={year}
          sightings={sightings}
        />
      )}

      {views.wordcloud && (
        <WordCloud year={year} />
      )}

      {views.timeline && (
        <HistoricalTimeline year={year} />
      )}

      {!hasVisibleViews && (
        <p className="dashboard-empty">
          No visualizations selected.
          Open Dashboard Views to choose what to display.
        </p>
      )}
    </div>
  );
}
