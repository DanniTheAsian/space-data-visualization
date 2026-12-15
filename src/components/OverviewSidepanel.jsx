import ActivityHeatmap from "./ActivityHeatmap";
import ObservationChart from "./Chart";
import "./OverviewSidepanel.css";
import ShapeChart from "./ShapeChart";
import TotalSightings from "./TotalSightings";

export default function Overview({
  sightings,
  allShapeSightings,
  selectedShape = null,
  onShapeSelect,
  stateName,
  year,
  compare = null,
  onYearChange,
}) {
  // The period the numbers below cover, shown first in the header
  const periodLabel = compare
    ? `${compare.from} vs ${compare.to}`
    : year ?? "All years";

  return (
    <>
      <h2>
        <span className="header-year">{periodLabel}</span> - Overview /{" "}
        {stateName ?? "United states"}
      </h2>
        <p style={{ fontSize: 12 }}>
          The number of reported UFO sightings and how it has changed over
          the years, or month by month within a single year.
        </p>
      <TotalSightings sightings={sightings} year={year} compare={compare} />

      <ObservationChart
        sightings={sightings}
        year={year}
        compare={compare}
        onYearChange={onYearChange}
      />

      <div className="overview-divided">
        <h2>Shape Distribution</h2>

        <p style={{ fontSize: 12}}>
          The shapes people describe when they report a sighting, from simple
          lights and fireballs to triangles and disks.
        </p>

        <ShapeChart
          year={year}
          compare={compare}
          sightings={allShapeSightings}
          selectedShape={selectedShape}
          onShapeSelect={onShapeSelect}
        />
      </div>

      <div>
        <h2>Activity Over Time</h2>
          <p style={{ fontSize: 12 }}>
          When sightings happen during the week, by weekday and hour of the
          day. Brighter cells mean more reports.
        </p>
        <ActivityHeatmap year={year} compare={compare} sightings={sightings} />
      </div>    </>
  );
}