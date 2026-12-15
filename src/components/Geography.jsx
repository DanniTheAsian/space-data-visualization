import { useId, useMemo, useState } from "react";

import { FIRST_YEAR, LAST_YEAR, filterByPeriod } from "../lib/period";
import { US_STATES, countByState } from "../lib/stateCounts";
import { populationFor } from "../lib/statePopulation";
import SettlementChart from "./SettlementChart";
import "./Geography.css";

const TOP_COUNT = 10;

// Only the 50 states (no DC or Puerto Rico)
const STATE_NAMES = new Map(US_STATES.features.map((f) => [f.id, f.properties.name]));

const METRICS = [
  { id: "total", label: "Total" },
  { id: "rate", label: "Per 100,000" },
];

// Sightings per 100,000 residents for every state with population data
function ratesForYear(counts, year) {
  const rates = new Map();
  for (const id of STATE_NAMES.keys()) {
    const pop = populationFor(id, year);
    if (pop) rates.set(id, ((counts.get(id) ?? 0) / pop.population) * 1e5);
  }
  return rates;
}

// Average yearly rate over the whole period, so it compares with single years
function averageRates(sightings) {
  const byYear = new Map();
  for (const sighting of filterByPeriod(sightings, null)) {
    const year = Number(sighting.year);
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(sighting);
  }

  const years = LAST_YEAR - FIRST_YEAR + 1;
  const sums = new Map();
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    const rates = ratesForYear(countByState(byYear.get(year) ?? []), year);
    for (const [id, rate] of rates) sums.set(id, (sums.get(id) ?? 0) + rate);
  }

  return new Map([...sums].map(([id, sum]) => [id, sum / years]));
}

// Map { FIPS id -> value } for one year, or the whole period (year = null)
function stateValues(sightings, year, metric) {
  let values;
  if (metric === "total") values = countByState(filterByPeriod(sightings, year));
  else if (year == null) values = averageRates(sightings);
  else values = ratesForYear(countByState(filterByPeriod(sightings, year)), year);

  return new Map([...values].filter(([id]) => STATE_NAMES.has(id)));
}

// [{ id, name, value }] sorted by value, highest first
function rankStates(sightings, year, metric) {
  return [...stateValues(sightings, year, metric)]
    .map(([id, value]) => ({ id, name: STATE_NAMES.get(id) ?? id, value }))
    .sort((a, b) => b.value - a.value);
}

function StateRows({ rows, startRank, maxValue, format, selectedId, onSelect }) {
  const width = (value) => `${maxValue > 0 ? (value / maxValue) * 100 : 0}%`;

  return (
    <ol className="geography-rows" start={startRank}>
      {rows.map((row, i) => {
        const isSelected = row.id === selectedId;
        return (
          <li key={row.id}>
            <button
              type="button"
              className={isSelected ? "geography-row is-selected" : "geography-row"}
              aria-pressed={isSelected}
              title={isSelected ? "Show all states" : `Show ${row.name} on the map`}
              onClick={() => onSelect({ id: row.id, name: row.name })}
            >
              <span className="geography-rank">{startRank + i}</span>
              <span className="geography-name">{row.name}</span>

              <span aria-hidden="true">
                <span
                  className="geography-bar"
                  style={{ width: width(row.value) }}
                />
              </span>

              <span className="geography-count">{format(row.value)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// Geography tab: states ranked by sightings, in total or per 100,000 residents.
// year = null means the whole period.
export default function Geography({
  allSightings = [],
  year = null,
  selectedState = null,
  onStateSelect,
}) {
  const [metric, setMetric] = useState("total");
  const [isExpanded, setIsExpanded] = useState(false);
  const moreId = useId();
  const isRate = metric === "rate";

  const rows = useMemo(
    () => rankStates(allSightings, year, metric),
    [allSightings, year, metric]
  );

  // Sorted descending, so the first row has the longest bar
  const maxValue = rows[0]?.value ?? 0;

  const format = isRate
    ? (value) => value.toFixed(2)
    : (value) => value.toLocaleString("en-US");

  const period = year == null ? `${FIRST_YEAR}–${LAST_YEAR}` : String(year);

  const rowProps = {
    maxValue,
    format,
    selectedId: selectedState?.id,
    onSelect: onStateSelect,
  };

  return (
    <div className="geography">
      <h2>
        <span className="header-year">{year ?? "All years"}</span> - Geography / Top states
      </h2>
      <p className="geography-intro">
        {isRate
          ? `US states with the most UFO sightings per 100,000 residents in ${period}`
          : `US states with the most UFO sightings in ${period}`}
        . Click a state to show it on the map.
      </p>

      <div className="geography-metric" role="group" aria-label="Count sightings">
        {METRICS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={metric === id}
            onClick={() => setMetric(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p>No sightings in {period}.</p>
      ) : (
        <>
          <StateRows rows={rows.slice(0, TOP_COUNT)} startRank={1} {...rowProps} />

          {rows.length > TOP_COUNT && (
            <>
              {/* Always rendered so the height can animate both ways */}
              <div
                id={moreId}
                className={isExpanded ? "geography-more is-open" : "geography-more"}
                inert={!isExpanded}
              >
                <div className="geography-more-inner">
                  <StateRows
                    rows={rows.slice(TOP_COUNT)}
                    startRank={TOP_COUNT + 1}
                    {...rowProps}
                  />
                </div>
              </div>

              <button
                type="button"
                className="geography-toggle"
                aria-expanded={isExpanded}
                aria-controls={moreId}
                onClick={() => setIsExpanded((open) => !open)}
              >
                {isExpanded ? "Show less" : `Show all ${rows.length} states`}
                <svg aria-hidden="true" viewBox="0 0 24 24" className="geography-chevron">
                  <path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </>
          )}
        </>
      )}

      {isRate && (
        <p className="geography-note">
          Sightings divided by the state&apos;s total population, times 100,000.
          {year == null &&
            ` For ${FIRST_YEAR}–${LAST_YEAR} it is the average per year.`}{" "}
          Census estimates cover 2000–2023; other years use the nearest year.
        </p>
      )}

      <SettlementChart allSightings={allSightings} year={year} selectedState={selectedState} />
    </div>
  );
}
