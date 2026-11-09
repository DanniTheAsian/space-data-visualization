import ObservationChart from "./Chart";

export default function SidePanel({
  sightings,
  year,
  sighting,
  onClose,
}) {
  if (sighting) {
    return (
      <div>
        <button onClick={onClose}>
          ← Tilbage til graferne
        </button>

        <h2>
          {sighting.city}, {sighting.state}
        </h2>

        <p>
          {sighting.date} · {sighting.shape}
        </p>

        {sighting.image && (
          <img src={sighting.image} alt="" />
        )}

        <p>{sighting.comment}</p>
      </div>
    );
  }

  return (
    <div>
      <h2>UFO-observationer i {year}</h2>

      <p>
        Klik på en prik på kortet for at læse vidnets beretning.
      </p>

      <ObservationChart sightings={sightings} />
    </div>
  );
}