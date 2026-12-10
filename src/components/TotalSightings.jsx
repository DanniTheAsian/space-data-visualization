import { useMemo } from "react";

import { FROM_COLOR, TO_COLOR, changeArrow, countChange } from "../lib/compare";
import { LAST_YEAR, MAP_FIRST_YEAR, filterByPeriod } from "../lib/period";
import "./TotalSightings.css";

function CompareTotals({ sightings, compare }) {
  const totals = useMemo(
    () => ({
      from: filterByPeriod(sightings, compare.from).length,
      to: filterByPeriod(sightings, compare.to).length,
    }),
    [sightings, compare.from, compare.to]
  );

  return (
    <div className="total-sightings">
      <span className="total-sightings-label">Total sightings</span>
      <div className="total-sightings-compare">
        <div>
          <span className="total-sightings-year" style={{ color: FROM_COLOR }}>
            {compare.from}
          </span>
          <strong className="total-sightings-value">
            {totals.from.toLocaleString("en-US")}
          </strong>
        </div>
        <div>
          <span className="total-sightings-year" style={{ color: TO_COLOR }}>
            {compare.to}
          </span>
          <strong className="total-sightings-value">
            {totals.to.toLocaleString("en-US")}
          </strong>
        </div>
      </div>
      <span className="total-sightings-change">
        {changeArrow(totals.from, totals.to)}
        {countChange(totals.from, totals.to)}
      </span>
    </div>
  );
}

// Number of sightings in the given year, or from firstYear (default 1950, like
// the Overview chart) to LAST_YEAR if year is null.
// With compare = { from, to } it shows both years and the change.
export default function TotalSightings({
  sightings = [],
  year = null,
  compare = null,
  firstYear = MAP_FIRST_YEAR,
}) {
  const total = useMemo(
    () => filterByPeriod(sightings, year, firstYear).length,
    [sightings, year, firstYear]
  );

  if (compare) return <CompareTotals sightings={sightings} compare={compare} />;

  return (
    <div className="total-sightings">
      <span className="total-sightings-label">
        Total sightings {year == null ? `${firstYear}–${LAST_YEAR}` : `in ${year}`}
      </span>
      <strong className="total-sightings-value">
        {total.toLocaleString("en-US")}
      </strong>
    </div>
  );
}
