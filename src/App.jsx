import { useCallback, useEffect, useMemo, useState } from "react";

import SidePanel from "./components/SidePanel";
import UfoMap from "./components/UfoMap";
import YearSlider from "./components/YearSlider";

import { LAST_YEAR } from "./lib/period";
import { filterByState } from "./lib/stateCounts";

import "./App.css";

const EMPTY = [];

export default function App() {
  const [selectedYear, setSelectedYear] = useState(1995);
  const [selectedSighting, setSelectedSighting] = useState(null);
  // State selected on the map: { id, name } or null
  const [selectedState, setSelectedState] = useState(null);
  const [sightings, setSightings] = useState(null);
  const [error, setError] = useState(null);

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

  // The side panel only shows data from the selected state.
  const panelSightings = useMemo(
    () =>
      selectedState
        ? filterByState(sightings ?? EMPTY, selectedState.id)
        : sightings,
    [sightings, selectedState]
  );

  // Clicking the selected state again clears the selection.
  const handleStateSelect = useCallback((state) => {
    setSelectedState((current) => (current?.id === state.id ? null : state));
    setSelectedSighting(null);
  }, []);

  function handleYearChange(nextYear) {
    // Cap the year, so typing a later one cannot select it.
    setSelectedYear(Math.min(Number(nextYear), LAST_YEAR));
    setSelectedSighting(null);
  }

  if (error) {
    return <p style={{ color: "var(--color-text)", padding: 24 }}>Error: {error}</p>;
  }

  if (!sightings) {
    return <p style={{ color: "var(--color-text)", padding: 24 }}>Loading data…</p>;
  }

  const sightingsThisYear = sightingsByYear.get(selectedYear) ?? EMPTY;

  return (
    <div className="dashboard">
      {/* LEFT: UFO map */}
      <div className="left">
        <UfoMap
          sightings={sightingsThisYear}
          year={selectedYear}
          selectedState={selectedState}
          onStateSelect={handleStateSelect}
          onSelect={setSelectedSighting}
        />
      </div>

      {/* RIGHT: Year Slider, then the side panel */}
      <div className="right">
        <YearSlider
          year={selectedYear}
          onChange={handleYearChange}
        />

        <SidePanel
          sightings={panelSightings}
          selectedState={selectedState}
          onClearState={() => setSelectedState(null)}
          year={selectedYear}
          sighting={selectedSighting}
          onClose={() => setSelectedSighting(null)}
          onYearChange={handleYearChange}
        />
      </div>
    </div>
  );
}
