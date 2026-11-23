import { useState, useEffect } from "react";
import UfoMap from "./components/UfoMap";
import YearSlider from "./components/YearSlider";
import SidePanel from "./components/SidePanel";
import "./App.css";

export default function App() {
  const [selectedYear, setSelectedYear] = useState(1995);
  const [selectedSighting, setSelectedSighting] = useState(null);
  const [sightings, setSightings] = useState(null);

  const [error, setError] = useState(null);

useEffect(() => {
  fetch("/processed_data/uap_clean.json")
    .then((res) => {
      if (!res.ok) throw new Error(`Filen blev ikke fundet (${res.status})`);
      return res.json();
    })
    .then((data) => setSightings(data))
    .catch((err) => setError(err.message));
}, []);

if (error) return <p style={{ color: "white", padding: 24 }}>Fejl: {error}</p>;
if (!sightings) return <p style={{ color: "white", padding: 24 }}>Indlæser data…</p>;

  // The map, chart and cultural timeline all use the same selected year.
  const sightingsThisYear = sightings.filter(
    (s) => Number(s.year) === selectedYear
  );

  function handleYearChange(nextYear) {
    setSelectedYear(Number(nextYear));
    setSelectedSighting(null);
  }

  return (
    <div className="dashboard">
      <div className="left">
        <UfoMap
          sightings={sightingsThisYear}
          onSelect={setSelectedSighting}
        />
      </div>

      <div className="right">
        {/* Keep your existing YearSlider.jsx, including Play/Pause. */}
        <YearSlider year={selectedYear} onChange={handleYearChange} />

        <SidePanel
          sightings={sightings}
          year={selectedYear}
          sighting={selectedSighting}
          onClose={() => setSelectedSighting(null)}
          onYearChange={handleYearChange}
        />
      </div>
    </div>
  );
}
