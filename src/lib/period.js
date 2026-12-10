// LAST_YEAR is also the latest year that can be selected.
// Years covered when "All" is selected in the side panel (inclusive)
export const FIRST_YEAR = 1990;
export const LAST_YEAR = 2024;
// First year shown on the map when "All" is selected (map only; the side
// panel's "All" uses FIRST_YEAR).
export const MAP_FIRST_YEAR = 1950;

// Sightings in one year, or in the whole period when year is null.
// firstYear sets where the whole period starts (default FIRST_YEAR).
export function filterByPeriod(sightings, year, firstYear = FIRST_YEAR) {
  return sightings.filter((sighting) => {
    const sightingYear = Number(sighting.year);
    if (year != null) return sightingYear === Number(year);
    return sightingYear >= firstYear && sightingYear <= LAST_YEAR;
  });
}
