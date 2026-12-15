import { useState } from "react";

import { FIRST_YEAR } from "../lib/period";

import CompareToggle from "./CompareToggle";
import Demography from "./Demography";
import Events from "./Event";
import Geography from "./Geography";
import Nav from "./Nav";
import Overview from "./OverviewSidepanel";

// A state or year the panel is limited to, with a button that removes it
function SelectedFilter({ label, clearLabel, onClear }) {
  return (
    <div className="selected-state">
      <span>
        Showing data for <strong>{label}</strong>
      </span>
      <button type="button" aria-label={clearLabel} title={clearLabel} onClick={onClear}>
        ✕
      </button>
    </div>
  );
}

export default function SidePanel({
  sightings,
  allSightings,
  year,
  selectedState = null,
  onStateSelect,
  onClearState,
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

  // Compare has its own years
  const showYearFilter = periodYear != null && !comparing;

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

      {(selectedState || showYearFilter) && (
        <div className="selected-filters">
          {selectedState && (
            <SelectedFilter
              label={selectedState.name}
              clearLabel="Clear selected state"
              onClear={onClearState}
            />
          )}
          {showYearFilter && (
            <SelectedFilter
              label={periodYear}
              clearLabel="Show all years"
              onClear={() => onPeriodChange("all")}
            />
          )}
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