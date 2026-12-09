import { useEffect, useMemo, useState } from "react";

import { filterByPeriod } from "../lib/period";
import { filterByState } from "../lib/stateCounts";
import {
  aggregateBySettlement,
  rankSettlementTiers,
  MIXED_SETTLEMENT_EXPLANATION,
} from "../lib/settlementStats";
import "./SettlementChart.css";

// The compact {id: tierCode} lookup (scripts/build-settlement-lookup.js),
// fetched once -- not the full per-year classification files, which carry
// far more than this chart needs and would be ~19MB combined across years.
function useSettlementLookup() {
  const [state, setState] = useState({ lookup: null, error: false });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/sighting-context/settlement-by-id.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Settlement lookup missing (${response.status})`);
        return response.json();
      })
      .then((data) => setState({ lookup: data, error: false }))
      .catch((error) => {
        if (error.name !== "AbortError") {
          console.warn("Settlement classification unavailable:", error);
          setState({ lookup: null, error: true });
        }
      });
    return () => controller.abort();
  }, []);

  return state;
}

// "Sightings by settlement type" -- Rural/Suburban/Urban/Urban centre/Mixed,
// responding to the same period (year or All) and state filters as the rest
// of the Geography tab, including a state selected via the map, a direct
// click on a state row, or the location search bar (all three already funnel
// through the same `selectedState` prop this component receives).
//
// No "per 100,000" toggle yet -- that needs a population-by-settlement-type
// aggregate that does not exist yet (see the GHS-POP feasibility
// investigation); this only ever shows total counts.
export default function SettlementChart({ allSightings = [], year = null, selectedState = null }) {
  const { lookup, error } = useSettlementLookup();

  const filtered = useMemo(() => {
    const byPeriod = filterByPeriod(allSightings, year);
    return selectedState ? filterByState(byPeriod, selectedState.id) : byPeriod;
  }, [allSightings, year, selectedState]);

  const aggregate = useMemo(
    () => (lookup ? aggregateBySettlement(filtered, lookup) : null),
    [filtered, lookup]
  );

  const rows = useMemo(() => (aggregate ? rankSettlementTiers(aggregate) : []), [aggregate]);
  const maxCount = rows[0]?.count ?? 0;

  if (error) {
    return (
      <div className="settlement-chart">
        <h3>Sightings by settlement type</h3>
        <p className="settlement-chart-note">Settlement classification data is not available.</p>
      </div>
    );
  }

  if (!aggregate) {
    return (
      <div className="settlement-chart">
        <h3>Sightings by settlement type</h3>
        <p className="settlement-chart-note">Loading settlement classification…</p>
      </div>
    );
  }

  const unavailable = aggregate.excludedPre1975 + aggregate.excludedWater + aggregate.noData;
  const coveragePct = aggregate.total > 0 ? (aggregate.classified / aggregate.total) * 100 : 0;

  return (
    <div className="settlement-chart">
      <h3>Sightings by settlement type</h3>

      {aggregate.total === 0 ? (
        <p>No sightings in this selection.</p>
      ) : (
        <div className="settlement-chart-rows" role="list" aria-label="Sightings by settlement type">
          {rows.map((row) => (
            <div className="settlement-chart-row" role="listitem" key={row.tier}>
              <span className="settlement-chart-name">
                {row.label}
                {row.tier === "mixed" && (
                  <span
                    className="settlement-chart-info"
                    tabIndex={0}
                    role="img"
                    aria-label={MIXED_SETTLEMENT_EXPLANATION}
                    title={MIXED_SETTLEMENT_EXPLANATION}
                  >
                    ⓘ
                  </span>
                )}
              </span>

              <div aria-hidden="true">
                <div
                  className={
                    row.count === maxCount && maxCount > 0
                      ? "settlement-chart-bar is-highest"
                      : "settlement-chart-bar"
                  }
                  style={{ width: maxCount > 0 ? `${(row.count / maxCount) * 100}%` : "0%" }}
                />
              </div>

              <span className="settlement-chart-count">{row.count.toLocaleString("en-US")}</span>
            </div>
          ))}
        </div>
      )}

      {aggregate.total > 0 && (
        <p className="settlement-chart-note">
          {aggregate.classified.toLocaleString("en-US")} of{" "}
          {aggregate.total.toLocaleString("en-US")} observations classified ({coveragePct.toFixed(1)}%).
          {aggregate.excludedPre1975 > 0 &&
            ` ${aggregate.excludedPre1975.toLocaleString("en-US")} predate 1975 classification coverage.`}
          {unavailable - aggregate.excludedPre1975 > 0 &&
            ` ${(unavailable - aggregate.excludedPre1975).toLocaleString("en-US")} have no settlement classification available.`}
        </p>
      )}
    </div>
  );
}
