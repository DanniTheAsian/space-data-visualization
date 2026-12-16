import { useCallback, useEffect, useMemo, useState } from "react";

import SidePanel from "./components/SidePanel";
import UfoMap from "./components/UfoMap";

import { LAST_YEAR, MAP_FIRST_YEAR } from "./lib/period";
import { filterByState } from "./lib/stateCounts";

import "./App.css";

const EMPTY = [];

const filterByShape = (sightings, shape) =>
  sightings.filter((s) => s.shape?.trim().toLowerCase() === shape);

export default function App() {
  const [selectedYear, setSelectedYear] = useState(1995);
  // "all" or "year": shared by the map's year picker and the side panel
  const [period, setPeriod] = useState("all");
  // The side panel can be folded away to the right, giving the map the space
  const [panelOpen, setPanelOpen] = useState(true);
  // State selected on the map: { id, name } or null
  const [selectedState, setSelectedState] = useState(null);
  // UFO shape picked in the side panel (lower case) or null
  const [selectedShape, setSelectedShape] = useState(null);
  const [sightings, setSightings] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}processed_data/uap_clean.json`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Data file not found (${response.status})`);
        }
        return response.json();
      })
      .then((data) => setSightings(data))
      .catch((err) => setError(err.message));
  }, []);

  // Everything on the map and in the panel is limited to the selected shape.
  const shapeSightings = useMemo(
    () =>
      selectedShape ? filterByShape(sightings ?? EMPTY, selectedShape) : sightings ?? EMPTY,
    [sightings, selectedShape]
  );

  // Stable arrays per year let Supercluster reuse its cached indexes.
  const sightingsByYear = useMemo(() => {
    const byYear = new Map();

    for (const sighting of shapeSightings) {
      const year = Number(sighting.year);
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(sighting);
    }

    return byYear;
  }, [shapeSightings]);

  // Map sightings for "All": one stable array, so Supercluster can cache it.
  const mapAllSightings = useMemo(
    () =>
      shapeSightings.filter((sighting) => {
        const year = Number(sighting.year);
        return year >= MAP_FIRST_YEAR && year <= LAST_YEAR;
      }),
    [shapeSightings]
  );

  // The selected state with every shape: the shape chart keeps all its rows,
  // so another shape can be picked.
  const stateSightings = useMemo(
    () =>
      selectedState
        ? filterByState(sightings ?? EMPTY, selectedState.id)
        : sightings ?? EMPTY,
    [sightings, selectedState]
  );

  // The side panel only shows data from the selected state and shape.
  const panelSightings = useMemo(
    () => (selectedShape ? filterByShape(stateSightings, selectedShape) : stateSightings),
    [stateSightings, selectedShape]
  );

  // Picking the selected state again in the side panel clears the selection.
  // (The map ignores clicks on the state that is already selected.)
  const handleStateSelect = useCallback((state) => {
    setSelectedState((current) => (current?.id === state.id ? null : state));
  }, []);

  // Clicking outside a state on the map, or the chip in its top right corner.
  const clearState = useCallback(() => setSelectedState(null), []);

  // Picking the selected shape again clears it.
  const handleShapeSelect = useCallback((shape) => {
    setSelectedShape((current) => (current === shape ? null : shape));
  }, []);

  function handleYearChange(nextYear) {
    // Cap the year, so typing a later one cannot select it.
    setSelectedYear(Math.min(Number(nextYear), LAST_YEAR));
  }

  if (error) {
    return <p style={{ color: "var(--color-text)", padding: 24 }}>Error: {error}</p>;
  }

  if (!sightings) {
    return <p style={{ color: "var(--color-text)", padding: 24 }}>Loading data…</p>;
  }

  const mapSightings =
    period === "all"
      ? mapAllSightings
      : sightingsByYear.get(selectedYear) ?? EMPTY;

  return (
    <div className={panelOpen ? "dashboard" : "dashboard is-panel-closed"}>
      {/* LEFT: UFO map */}
      <div className="left">
        <UfoMap
          sightings={mapSightings}
          year={selectedYear}
          period={period}
          onPeriodChange={setPeriod}
          onYearChange={handleYearChange}
          selectedState={selectedState}
          onStateSelect={handleStateSelect}
          onStateClear={clearState}
          selectedShape={selectedShape}
          onShapeClear={() => setSelectedShape(null)}
        />

        {/* Tab on the map's right edge that folds the side panel in and out */}
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={panelOpen}
          aria-controls="side-panel"
          aria-label={panelOpen ? "Hide side panel" : "Show side panel"}
          title={panelOpen ? "Hide side panel" : "Show side panel"}
          onClick={() => setPanelOpen((open) => !open)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m10 7 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* RIGHT: side panel */}
      <div className="right" id="side-panel" aria-hidden={!panelOpen}>
        <SidePanel
          sightings={panelSightings}
          allSightings={shapeSightings}
          allShapeSightings={stateSightings}
          selectedShape={selectedShape}
          onShapeSelect={handleShapeSelect}
          selectedState={selectedState}
          onStateSelect={handleStateSelect}
          year={selectedYear}
          onYearChange={handleYearChange}
          period={period}
          onPeriodChange={setPeriod}
        />
      </div>
    </div>
  );
}
