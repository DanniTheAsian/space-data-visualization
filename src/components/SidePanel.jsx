import ObservationChart from "./Chart";

export default function SidePanel({ year, sighting, onClose }) {
  // Hvis man har klikket på en prik: vis detaljer
  if (sighting) {
    return (
      <div>
        <button onClick={onClose}>← Tilbage til graferne</button>
        <h2>{sighting.city}, {sighting.state}</h2>
        <p>{sighting.date} · {sighting.shape}</p>
        {sighting.image && <img src={sighting.image} alt="" />}
        <p>{sighting.comment}</p>
      </div>
    );
  }

  // Ellers: vis graferne
  return (
    <div>
      <h2>UFO-observationer i {year}</h2>
      <p>Klik på en prik på kortet for at læse vidnets beretning.</p>
      {/* Graferne kommer her senere */}
      <ObservationChart/>
    </div>
  );
}