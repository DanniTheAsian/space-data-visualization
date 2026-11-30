import population from "../data/state-population.json";

// Census estimates exist for 2000–2023. Other years use the nearest year with data,
// so rates before 2000 are approximate (populations were smaller then).
export function populationFor(fips, year) {
  const byYear = population[fips];
  if (!byYear) return null;

  let nearest = null;
  for (const y of Object.keys(byYear).map(Number)) {
    if (nearest === null || Math.abs(y - year) < Math.abs(nearest - year)) nearest = y;
  }
  return { population: byYear[nearest], year: nearest };
}

// Sightings per 100,000 residents, or null without population data
export function per100k(count, fips, year) {
  const pop = populationFor(fips, year);
  if (!pop) return null;
  return { rate: (count / pop.population) * 1e5, populationYear: pop.year };
}

// Fixed colour steps (lower bound per step), the same for every year so colours are
// comparable. Each step is ~3x the previous, since rates range from ~0.02 to ~10.
export const RATE_THRESHOLDS = [0, 0.1, 0.3, 1, 3];

// Viridis: colour-blind friendly, lightness rises evenly from few to many
export const RATE_COLORS = ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"];

export const RATE_LABELS = RATE_THRESHOLDS.map((t, i) => {
  const next = RATE_THRESHOLDS[i + 1];
  if (next === undefined) return `${t}+`;
  if (t === 0) return `<${next}`;
  return `${t}–${next}`;
});

export function rateColor(rate) {
  let i = 0;
  while (i + 1 < RATE_THRESHOLDS.length && rate >= RATE_THRESHOLDS[i + 1]) i++;
  return RATE_COLORS[i];
}

function formatRate(rate) {
  return rate.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Text shared by the state tooltip and the map controls
export function stateSummary(name, count, rate, year) {
  const sightings = `${count.toLocaleString("en-US")} ${
    count === 1 ? "sighting" : "sightings"
  } in ${year}`;
  if (!rate) return { name, sightings, rate: null, note: null };
  return {
    name,
    sightings,
    rate: `${formatRate(rate.rate)} per 100,000 residents`,
    note:
      rate.populationYear !== year
        ? `Based on ${rate.populationYear} population`
        : null,
  };
}
