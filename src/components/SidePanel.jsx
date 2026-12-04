import { useState } from "react";

import ObservationChart from "./Chart";
import Header from "./Header";
import HistoricalTimeline from "./HistoricalTimeline";
import Nav from "./Nav";
import Overview from "./OverviewSidepanel";
import PeriodToggle from "./PeriodToggle";
import ShapeChart from "./ShapeChart";

export default function SidePanel({
  sightings,
  year,
  selectedState = null,
  onClearState,
  onYearChange,
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const [period, setPeriod] = useState("all");

  // null means all years
  const periodYear = period === "year" ? year : null;

  // Picking a year in the panel shows the data for that year.
  function handleYearChange(nextYear) {
    setPeriod("year");
    onYearChange(nextYear);
  }

  return (
    <div className="side-panel">
      <Header year={year} setYear={handleYearChange} />
      <Nav activeTab={activeTab} onTabChange={setActiveTab} />
      <PeriodToggle period={period} year={year} onChange={setPeriod} />

      {selectedState && (
        <div className="selected-state">
          <span>
            Showing data for <strong>{selectedState.name}</strong>
          </span>
          <button
            type="button"
            aria-label="Clear selected state"
            title="Clear selected state"
            onClick={onClearState}
          >
            ✕
          </button>
        </div>
      )}

      <div className="side-panel-content">
        {activeTab === "overview" ? (
          <Overview
            sightings={sightings}
            stateName={selectedState?.name}
            year={periodYear}
            onYearChange={handleYearChange}
          />
        ) : (
          <>
            <p>
              Click on a UFO marker on the map to explore
              the witness report.
            </p>

            <ObservationChart
              sightings={sightings}
              year={periodYear}
              onYearChange={handleYearChange}
            />

            <ShapeChart
              year={periodYear}
              sightings={sightings}
            />

            <HistoricalTimeline year={year} />
          </>
        )}
      </div>
    </div>
  );
}