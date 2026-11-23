
import ObservationChart from "./Chart";
import HistoricalTimeline from "./HistoricalTimeline";
import WordCloud from "./WordCloud";

export default function SidePanel({
  sightings,
  year,
  sighting,
  onClose,
  onYearChange,
}) {
  // Show details when a UFO sighting is selected
  if (sighting) {
    const date = sighting.occurredAt ?? sighting.date;
    const description = sighting.summary ?? sighting.comment;

    return (
      <div className="sighting-details">
        <button type="button" onClick={onClose}>
          ← Back to the graphs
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

        <h3>Witness description</h3>
        <p>{description}</p>
      </div>
    );
  }

  // Default view: graph, word cloud and cultural timeline
  return (
    <div className="side-panel">
      <h2>UFO-observationer i {year}</h2>

      <p>
        Klik på en UFO-markør på kortet for at læse
        vidnets beretning.
      </p>

      {/* UFO observations graph */}
      <ObservationChart
        sightings={sightings}
        year={year}
        onYearChange={onYearChange}
      />

      {/* Word cloud from main */}
      <WordCloud year={year} />

      {/* Historical and cultural events */}
      <HistoricalTimeline year={year} />
    </div>
  );
}
