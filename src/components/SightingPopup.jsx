
export default function SightingPopup({ sighting }) {
  const {
    id,
    date,
    shape,
    lat,
    lng,
    city,
    state,
    country,
    summary,
    explanation,
    href,
  } = sighting;

  return (
    <div className="sighting-popup">
      <span className="popup-label">UAP SIGHTING #{id}</span>

      <h3>{[city, state].filter(Boolean).join(", ") || "Unknown location"}</h3>

      <div className="popup-meta">
        <span>{date}</span>
        <br/>
        <span>{shape || "Unknown"}</span>
      </div>

      <p className="popup-summary">
        {summary || "No summary available."}
      </p>

      {explanation && (
        <p className="popup-explanation">
          Possible explanation: {explanation}
        </p>
      )}

      {href && (
        <a
          href={`https://nuforc.org${href}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View NUFORC report ↗
        </a>
      )}
    </div>
  );
}
