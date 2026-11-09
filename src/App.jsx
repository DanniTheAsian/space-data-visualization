import { useState } from "react";
import UfoMap from "./components/UfoMap";
import YearSlider from "./components/YearSlider";
import SidePanel from "./components/SidePanel";
import sightings from "./data/sightings";
import "./App.css";

export default function App() {
  const [selectedYear, setSelectedYear] = useState(1995);
  const [selectedSighting, setSelectedSighting] = useState(null);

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
          year={selectedYear}
          sighting={selectedSighting}
          onClose={() => setSelectedSighting(null)}
          onYearChange={handleYearChange}
        />
      </div>
    </div>
  );
}
