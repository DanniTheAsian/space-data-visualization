import { useEffect, useState } from "react";

// DC and Puerto Rico are not states, so they are left out of the US totals
import { EXCLUDED_NAMES } from "./stateCounts";

// Education data for people aged 25+ (Census ACS), one row per state and year.
const FILES = {
  population: `${import.meta.env.BASE_URL}processed_data/population25.json`,
  education: `${import.meta.env.BASE_URL}processed_data/education25.json`,
};

// Lowest to highest, so the bars read as a ladder
export const EDUCATION_LEVELS = [
  "GED or alternative credential",
  "Regular high school diploma",
  "Some college, less than 1 year",
  "Some college, 1 or more years, no degree",
  "Associate's degree",
  "Bachelor's degree",
  "Master's degree",
  "Professional school degree",
  "Doctorate degree",
];

function fetchJson(url) {
  return fetch(url).then((response) => {
    if (!response.ok) throw new Error(`Data file not found (${response.status})`);
    return response.json();
  });
}

// Fetched once and shared by every component that needs it
let dataPromise = null;

function loadData() {
  dataPromise ??= Promise.all([
    fetchJson(FILES.population),
    fetchJson(FILES.education),
  ]).then(([population, education]) => ({
    population,
    education,
    years: [...new Set(population.map((row) => row.year))].sort((a, b) => a - b),
  }));
  return dataPromise;
}

// Returns { data: { population, education, years } | null, error }
export function useDemographyData() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    loadData()
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  return { data, error };
}

function percent(part, whole) {
  return whole > 0 ? (part / whole) * 100 : null;
}

// Population 25+ and education shares for one state, or the whole US (stateName = null)
export function populationSummary(rows, stateName, year) {
  const yearRows = rows.filter((row) => row.year === year);

  if (stateName) {
    const row = yearRows.find((r) => r.state === stateName);
    if (!row) return null;
    return {
      population25: row.population25_estimate,
      highSchoolPct: row.high_school_or_higher_pct,
      bachelorPct: row.bachelor_or_higher_pct,
    };
  }

  let population25 = 0;
  let highSchool = 0;
  let bachelor = 0;
  for (const row of yearRows) {
    if (EXCLUDED_NAMES.has(row.state)) continue;
    population25 += row.population25_estimate;
    highSchool += row.high_school_or_higher_count;
    bachelor += row.bachelor_or_higher_count;
  }
  if (population25 === 0) return null;

  return {
    population25,
    highSchoolPct: percent(highSchool, population25),
    bachelorPct: percent(bachelor, population25),
  };
}

// Census levels shown together as one bar: both "some college" levels become one
const SOME_COLLEGE = "Some college, no degree";
const LEVEL_GROUP = {
  "Some college, less than 1 year": SOME_COLLEGE,
  "Some college, 1 or more years, no degree": SOME_COLLEGE,
};
const groupOf = (level) => LEVEL_GROUP[level] ?? level;
// Bar order: EDUCATION_LEVELS order with the merged levels as one entry
const EDUCATION_GROUPS = [...new Set(EDUCATION_LEVELS.map(groupOf))];

// [{ level, pct }] in EDUCATION_LEVELS order, "some college" levels merged
export function educationBreakdown(educationRows, populationRows, stateName, year) {
  const totals = new Map(EDUCATION_GROUPS.map((level) => [level, 0]));

  for (const row of educationRows) {
    const group = groupOf(row.education);
    if (row.year !== year || !totals.has(group)) continue;
    if (stateName ? row.state !== stateName : EXCLUDED_NAMES.has(row.state)) continue;
    totals.set(group, totals.get(group) + row.education_estimate);
  }

  const population25 = populationSummary(populationRows, stateName, year)?.population25;
  if (!population25) return [];

  return EDUCATION_GROUPS.map((level) => ({
    level,
    pct: percent(totals.get(level), population25),
  }));
}

// [{ year, us, state }] share with a bachelor's degree or higher per year
export function bachelorTrend(rows, years, stateName) {
  return years.map((year) => ({
    year,
    us: populationSummary(rows, null, year)?.bachelorPct ?? null,
    state: stateName
      ? populationSummary(rows, stateName, year)?.bachelorPct ?? null
      : null,
  }));
}
