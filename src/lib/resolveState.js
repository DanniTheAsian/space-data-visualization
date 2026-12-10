// Pure, DOM-free helpers for resolving a LocationSearch state result against
// Danni's FIPS-keyed selectedState system (see src/lib/stateCounts.js). Kept
// dependency-free (no React/Leaflet/CSS) so this logic is directly unit
// testable, and so LocationSearch.jsx/UfoMap.jsx stay thin wrappers around it.

export function normalizeStateName(name) {
  return String(name ?? '').trim().toLowerCase();
}

// features: US_STATES.features from lib/stateCounts.js (GeoJSON, id = FIPS code)
export function buildStateIdByName(features) {
  return new Map(
    (features ?? []).map((f) => [normalizeStateName(f?.properties?.name), f.id])
  );
}

// Decides what a searched-and-selected `entry` (from LocationSearch's
// us-locations.json index) should do against Danni's state-selection system,
// without touching the map or firing any callback itself -- the caller acts
// on the returned decision.
//
//   'select'     -- a different, selectable state than the current
//                    selection (or none selected yet): the caller should
//                    invoke onStateSelect so StateLayer's own effect flies
//                    to it and draws the highlight, identical to a direct
//                    click.
//   'renavigate' -- the searched state is ALREADY the current selection.
//                    Selection search is idempotent, not a toggle (unlike a
//                    direct map click, which does toggle) -- so the caller
//                    should re-navigate to its bounds directly, since
//                    selectedState isn't changing and StateLayer's effect
//                    (keyed off that actually changing) won't re-run.
//   'fallback'   -- no matching selectable state (e.g. Washington DC, which
//                    Danni's StateLayer excludes entirely) -- the caller
//                    should fall back to plain bounds-only navigation.
export function decideStateSearchAction(entry, selectedState, stateIdByName) {
  const stateId = stateIdByName?.get(normalizeStateName(entry?.name)) ?? null;
  if (!stateId) return { action: 'fallback', stateId: null };
  if (selectedState?.id === stateId) return { action: 'renavigate', stateId };
  return { action: 'select', stateId };
}
