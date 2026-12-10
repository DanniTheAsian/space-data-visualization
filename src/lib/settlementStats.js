// Pure, DOM-free settlement-type aggregation helpers (three-category GHS-SMOD
// classification, see scripts/SETTLEMENT-3TIER.md). Used both by
// scripts/build-settlement-lookup.js (to build the compact per-id lookup) and
// by SettlementChart.jsx (to aggregate whatever sightings the existing
// period/state filters already produced) -- kept dependency-free so both sides
// can be unit tested with the project's plain `node --test` runner.

// The 3 categories the chart displays (GHS-SMOD 22/23/30, 21, 11-13), in no
// particular order here -- display order is sorted by count at render time.
// There is no "mixed" category: each sighting gets the most common category
// among the land pixels around it (plurality rule).
export const SETTLEMENT_TIERS = ['urban', 'suburban', 'rural'];

export const SETTLEMENT_LABELS = {
  urban: 'Urban',
  suburban: 'Suburban',
  rural: 'Rural',
};

// Builds the compact `{id: tierCode}` lookup used at runtime, restricted
// strictly to `integratedIds` -- never assumes every id in `settlementById`
// belongs to the currently integrated dataset (a prior investigation found
// 11,949 settlement-file ids that did not). `integratedIds` is read fresh
// from the live map dataset by the caller, so this stays correct across any
// future dataset expansion without needing a hardcoded count anywhere.
//
//   integratedIds: Iterable<string> -- ids actually present in uap_clean.json
//   settlementById: Map<string, { status, simplified }> -- raw per-year
//     settlement records, status is 'classified' | 'unknown_pre_1975' |
//     'no_valid_pixels'; simplified is one of SETTLEMENT_TIERS, 'water', or
//     absent when status isn't 'classified'.
//
// Returns a plain object { id: tierCode }. tierCode is one of
// SETTLEMENT_TIERS, 'water', or 'unknown_pre_1975'. An id with no settlement
// record at all is omitted entirely -- never fabricated as a fake tier.
export function buildSettlementLookup(integratedIds, settlementById) {
  const lookup = {};
  for (const id of integratedIds) {
    const rec = settlementById.get(id);
    if (!rec) continue;
    if (rec.status === 'classified') lookup[id] = rec.simplified;
    else if (rec.status === 'unknown_pre_1975') lookup[id] = 'unknown_pre_1975';
    // 'no_valid_pixels' (a coordinate with no raster data at all -- 0 cases
    // in the real dataset as of this writing, but handled explicitly rather
    // than silently) is also omitted, same as "no record at all": there is
    // genuinely nothing to report, not a fabricated tier.
  }
  return lookup;
}

// Aggregates an already-filtered sightings array (whatever the existing
// period/state filters produced) against the compact lookup. Distinguishes
// a genuine zero count for a tier (we checked, none fell in it) from every
// kind of "not classified" -- those are tracked in separate counters, never
// folded into a tier's count, so a caller can never mistake "no data" for
// "zero sightings there."
export function aggregateBySettlement(sightings, settlementById) {
  const counts = Object.fromEntries(SETTLEMENT_TIERS.map((tier) => [tier, 0]));
  let excludedPre1975 = 0;
  let excludedWater = 0;
  let noData = 0;

  for (const sighting of sightings) {
    const id = String(sighting?.id ?? '');
    const tier = settlementById?.[id];
    if (tier == null) { noData += 1; continue; }
    if (tier === 'unknown_pre_1975') { excludedPre1975 += 1; continue; }
    if (tier === 'water') { excludedWater += 1; continue; }
    if (Object.prototype.hasOwnProperty.call(counts, tier)) counts[tier] += 1;
    else noData += 1; // an unrecognized future tier code -- treated as missing, not silently dropped
  }

  const total = sightings.length;
  const classified = SETTLEMENT_TIERS.reduce((sum, tier) => sum + counts[tier], 0);
  return { counts, total, classified, excludedPre1975, excludedWater, noData };
}

// [{ tier, label, count }] sorted by count, highest first -- ties broken by
// the fixed SETTLEMENT_TIERS order for a stable, deterministic render.
export function rankSettlementTiers(aggregate) {
  return SETTLEMENT_TIERS
    .map((tier) => ({ tier, label: SETTLEMENT_LABELS[tier], count: aggregate.counts[tier] }))
    .sort((a, b) => b.count - a.count);
}

// The chart shows the three categories, one group each. Fixed order (it is
// also the colour order), so a group keeps its colour whatever the counts are.
export const SETTLEMENT_GROUPS = SETTLEMENT_TIERS.map((tier) => ({
  key: tier,
  label: SETTLEMENT_LABELS[tier],
  tiers: [tier],
}));

// [{ key, label, count }] in SETTLEMENT_GROUPS order.
export function groupSettlementTiers(aggregate) {
  return SETTLEMENT_GROUPS.map(({ key, label, tiers }) => ({
    key,
    label,
    count: tiers.reduce((sum, tier) => sum + (aggregate.counts[tier] ?? 0), 0),
  }));
}
