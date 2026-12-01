import { useEffect, useMemo, useState } from "react";

import UfoMap from "./components/UfoMap";
import YearSlider from "./components/YearSlider";
import SidePanel from "./components/SidePanel";
import DashboardControls, {
  DEFAULT_DASHBOARD_CONTROLS,
} from "./components/DashboardControls";

import "./App.css";

const EMPTY = [];

export default function App() {
  const [selectedYear, setSelectedYear] = useState(1995);
  const [selectedSighting, setSelectedSighting] = useState(null);
  const [sightings, setSightings] = useState(null);
  const [error, setError] = useState(null);
  const [shapeCounts, setShapeCounts] = useState({});

  // Shared state for filters, map layers and dashboard views.
  const [controls, setControls] = useState(DEFAULT_DASHBOARD_CONTROLS);

  useEffect(() => {
    fetch("/processed_data/uap_clean.json")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Data file not found (${response.status})`);
        }
        return response.json();
      })
      .then((data) => setSightings(data))
      .catch((err) => setError(err.message));
  }, []);

  // Stable arrays per year let Supercluster reuse its cached indexes.
  const sightingsByYear = useMemo(() => {
    const byYear = new Map();

    for (const sighting of sightings ?? []) {
      const year = Number(sighting.year);
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(sighting);
    }

    return byYear;
  }, [sightings]);

  function handleYearChange(nextYear) {
    setSelectedYear(Number(nextYear));
    setSelectedSighting(null);
  }

  if (error) {
    return <p style={{ color: "white", padding: 24 }}>Error: {error}</p>;
  }

  if (!sightings) {
    return <p style={{ color: "white", padding: 24 }}>Loading data…</p>;
  }

  const sightingsThisYear = sightingsByYear.get(selectedYear) ?? EMPTY;

  return (
    <div className="dashboard">
      {/* LEFT: UFO map */}
      <div className="left">
        <UfoMap
          sightings={sightingsThisYear}
          showSightings={controls.layers.sightings}
          shapeFilter={controls.filters.shape}
          onShapeCountsChange={setShapeCounts}
          onSelect={setSelectedSighting}
        />
      </div>

      {/* RIGHT: Year Slider, controls, then selected visualizations */}
      <div className="right">
        <YearSlider
          year={selectedYear}
          onChange={handleYearChange}
        />

        <div className="dashboard-controls-area">
          <DashboardControls
            controls={controls}
            onChange={setControls}
            shapeCounts={shapeCounts}
            year={selectedYear}
          />
        </div>

        <SidePanel
          sightings={sightings}
          year={selectedYear}
          sighting={selectedSighting}
          onClose={() => setSelectedSighting(null)}
          onYearChange={handleYearChange}
          views={controls.views}
        />
      </div>
    </div>
  );
}
