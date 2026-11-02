import { useState } from "react";
import UfoMap from "./components/UfoMap";
import YearSlider from "./components/YearSlider";
import SidePanel from "./components/SidePanel";
import sightings from "./data/sightings";
import "./App.css";

function App() {
  const [selectedYear, setSelectedYear] = useState(1995);
  const [selectedSighting, setSelectedSighting] = useState(null);

  // Kun observationer fra det valgte år
  const sightingsThisYear = sightings.filter((s) => s.year === selectedYear);

  return (
    <div className="dashboard">
      <div className="left">
        <UfoMap sightings={sightingsThisYear} onSelect={setSelectedSighting} />
        <YearSlider year={selectedYear} onChange={setSelectedYear} />
      </div>

      <div className="right">
        <SidePanel
          year={selectedYear}
          sighting={selectedSighting}
          onClose={() => setSelectedSighting(null)}
        />
      </div>
    </div>
  );
}

export default App;