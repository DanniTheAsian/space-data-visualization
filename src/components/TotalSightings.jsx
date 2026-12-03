import { useMemo } from "react";

import { FIRST_YEAR, LAST_YEAR, filterByPeriod } from "../lib/period";
import "./TotalSightings.css";

// Number of sightings in the given year, or in the whole period if year is null.
export default function TotalSightings({ sightings = [], year = null }) {
  const total = useMemo(
    () => filterByPeriod(sightings, year).length,
    [sightings, year]
  );

  return (
    <div className="total-sightings">
      <span className="total-sightings-label">
        Total sightings {year == null ? `${FIRST_YEAR}–${LAST_YEAR}` : `in ${year}`}
      </span>
      <strong className="total-sightings-value">
        {total.toLocaleString("en-US")}
      </strong>
    </div>
  );
}
