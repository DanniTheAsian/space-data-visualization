import ObservationChart from "./Chart";
import HistoricalTimeline from "./HistoricalTimeline";

export default function SidePanel({ year, sighting, onClose, onYearChange }) {
  if (sighting) {
    return (
      <div className="sighting-details">
        <button type="button" onClick={onClose}>
          ← Back to the graphs
        </button>
        <h2>{sighting.city}, {sighting.state}</h2>
        <p>{sighting.date} · {sighting.shape}</p>
        {sighting.image && <img src={sighting.image} alt="UFO sighting" />}
        <h3>Witness description</h3>
        <p>{sighting.comment}</p>
      </div>
    );
  }

  return (
    <div>
      <h2>UFO observations in {year}</h2>
      <p>Click a UFO marker on the map to read the witness description.</p>
      <ObservationChart year={year} onYearChange={onYearChange} />
      <HistoricalTimeline year={year} />
    </div>
  );
}
