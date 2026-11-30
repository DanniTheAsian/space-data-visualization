import { useState, useEffect, useMemo } from "react";

const EMPTY = [];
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

  // Group sightings by year once, so each year gets a stable array.
  // That lets the map cache its cluster index per year.
  const sightingsByYear = useMemo(() => {
    const byYear = new Map();
    for (const s of sightings ?? []) {
      const year = Number(s.year);
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(s);
    }
    return byYear;
  }, [sightings]);

if (error) return <p style={{ color: "white", padding: 24 }}>Fejl: {error}</p>;
if (!sightings) return <p style={{ color: "white", padding: 24 }}>Indlæser data…</p>;

  // The map, chart and cultural timeline all use the same selected year.
  const sightingsThisYear = sightingsByYear.get(selectedYear) ?? EMPTY;

  function handleYearChange(nextYear) {
    setSelectedYear(Number(nextYear));
    setSelectedSighting(null);
  }

  return (
    <div className="dashboard">
      <div className="left">
        <UfoMap
          sightings={sightingsThisYear}
          year={selectedYear}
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
