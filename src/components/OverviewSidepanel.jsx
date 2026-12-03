import ActivityHeatmap from "./ActivityHeatmap";
import ObservationChart from "./Chart";
import "./OverviewSidepanel.css";
import ShapeChart from "./ShapeChart";
import TotalSightings from "./TotalSightings";

export default function Overview({ sightings, stateName, year, onYearChange }) {
  return (
    <>
      <h2>Overview / {stateName ?? "United states"}</h2>
        <p style={{ fontSize: 12 }}>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit,
          sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
        </p>
      <TotalSightings sightings={sightings} year={year} />

      <ObservationChart
        sightings={sightings}
        year={year}
        onYearChange={onYearChange}
      />

      <div>
        <h2>Shape Distribution</h2>

        <p style={{ fontSize: 12}}>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit,
          sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
        </p>

        <ShapeChart year={year} sightings={sightings} />
      </div>

      <div>
        <h2>Activity Over Time</h2>
          <p style={{ fontSize: 12 }}>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit,
          sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
        </p>
        <ActivityHeatmap year={year} sightings={sightings} />
      </div>
    </>
  );
}