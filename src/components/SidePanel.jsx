import { useState } from "react";

import { FIRST_YEAR } from "../lib/period";

import ObservationChart from "./Chart";
import CompareToggle from "./CompareToggle";
import Demography from "./Demography";
import Header from "./Header";
import HistoricalTimeline from "./HistoricalTimeline";
import Events from "./Event";
import Nav from "./Nav";
import Overview from "./OverviewSidepanel";
import PeriodToggle from "./PeriodToggle";
import ShapeChart from "./ShapeChart";

export default function SidePanel({
  sightings,
  allSightings,
  year,
  selectedState = null,
  onClearState,
  onYearChange,
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const [period, setPeriod] = useState("all");
  // Compare is separate from All / Year and overrides it while on
  const [isComparing, setIsComparing] = useState(false);
  const [compareYears, setCompareYears] = useState(null);

  // null means all years
  const periodYear = period === "year" ? year : null;
  // The Demography tab has no compare mode
  const canCompare = activeTab !== "demography";
  const comparing = isComparing && canCompare;
  // { from, to } when comparing, otherwise null
  const compare = comparing ? compareYears : null;

  // Compare starts with the selected year and ten years earlier.
  function handleCompareToggle(on) {
    if (on && !compareYears) {
      setCompareYears({ from: Math.max(FIRST_YEAR, year - 10), to: year });
    }
    setIsComparing(on);
  }

  // Picking a year in the panel shows the data for that year.
  function handleYearChange(nextYear) {
    setIsComparing(false);
    setPeriod("year");
    onYearChange(nextYear);
  }

  return (
    <div className="side-panel">
      <Header year={year} setYear={handleYearChange} />
      <Nav activeTab={activeTab} onTabChange={setActiveTab} />
      {canCompare && (
        <CompareToggle
          enabled={isComparing}
          years={compareYears}
          onToggle={handleCompareToggle}
          onYearsChange={setCompareYears}
        />
      )}
      <PeriodToggle
        period={period}
        year={year}
        disabled={comparing}
        onChange={setPeriod}
      />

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
            compare={compare}
            onYearChange={handleYearChange}
          />
        ) : activeTab === "events" ? (
          <Events
            year={compare?.to ?? year}
            onYearChange={handleYearChange}
          />
        ) : activeTab === "demography" ? (
          <Demography
            allSightings={allSightings}
            selectedState={selectedState}
            year={periodYear}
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
              compare={compare}
              onYearChange={handleYearChange}
            />

            <ShapeChart
              year={periodYear}
              compare={compare}
              sightings={sightings}
            />

            <HistoricalTimeline year={compare?.to ?? year} />
          </>
        )}
      </div>
    </div>
  );
}