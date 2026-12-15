import { useState } from "react";

import { FIRST_YEAR } from "../lib/period";

import CompareToggle from "./CompareToggle";
import Demography from "./Demography";
import Events from "./Event";
import Geography from "./Geography";
import Nav from "./Nav";
import Overview from "./OverviewSidepanel";

export default function SidePanel({
  sightings,
  allSightings,
  // The selected state's sightings of every shape, for the shape chart
  allShapeSightings,
  selectedShape = null,
  onShapeSelect,
  year,
  selectedState = null,
  onStateSelect,
  onYearChange,
  // "all" or "year"; shared with the map's year picker (state lives in App)
  period,
  onPeriodChange,
}) {
  const [activeTab, setActiveTab] = useState("overview");
  // Compare is separate from All / Year and overrides it while on
  const [isComparing, setIsComparing] = useState(false);
  const [compareYears, setCompareYears] = useState(null);

  // null means all years
  const periodYear = period === "year" ? year : null;
  // Only the Overview tab has a compare mode
  const canCompare = activeTab === "overview";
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
    onPeriodChange("year");
    onYearChange(nextYear);
  }

  return (
    <div className="side-panel">
      <Nav activeTab={activeTab} onTabChange={setActiveTab} />
      {canCompare && (
        <CompareToggle
          enabled={isComparing}
          years={compareYears}
          onToggle={handleCompareToggle}
          onYearsChange={setCompareYears}
        />
      )}

      <div className="side-panel-content">
        {activeTab === "overview" ? (
          <Overview
            sightings={sightings}
            allShapeSightings={allShapeSightings}
            selectedShape={selectedShape}
            onShapeSelect={onShapeSelect}
            stateName={selectedState?.name}
            year={periodYear}
            compare={compare}
            onYearChange={handleYearChange}
          />
        ) : activeTab === "events" ? (
          <Events
            sightings={sightings}
            year={periodYear}
            onYearChange={handleYearChange}
          />
        ) : activeTab === "demography" ? (
          <Demography
            allSightings={allSightings}
            selectedState={selectedState}
            year={periodYear}
          />
        ) : (
          <Geography
            allSightings={allSightings}
            year={periodYear}
            selectedState={selectedState}
            onStateSelect={onStateSelect}
          />
        )}
      </div>
    </div>
  );
}