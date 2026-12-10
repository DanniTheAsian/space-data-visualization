import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSettlementLookup,
  aggregateBySettlement,
  rankSettlementTiers,
  groupSettlementTiers,
  SETTLEMENT_TIERS,
} from './settlementStats.js';

describe('buildSettlementLookup', () => {
  test('joins by id, keeping only ids present in the integrated dataset', () => {
    const integratedIds = new Set(['1', '2']);
    const settlementById = new Map([
      ['1', { status: 'classified', simplified: 'urban' }],
      ['2', { status: 'classified', simplified: 'rural' }],
      // '3' exists in the settlement files but is NOT part of the
      // integrated dataset (e.g. a future-expansion candidate) -- must be
      // excluded even though a settlement record exists for it.
      ['3', { status: 'classified', simplified: 'suburban' }],
    ]);
    const lookup = buildSettlementLookup(integratedIds, settlementById);
    assert.deepEqual(lookup, { '1': 'urban', '2': 'rural' });
  });

  test('omits an integrated id with no settlement record at all (never fabricates a tier)', () => {
    const integratedIds = new Set(['1', '2']);
    const settlementById = new Map([['1', { status: 'classified', simplified: 'urban' }]]);
    const lookup = buildSettlementLookup(integratedIds, settlementById);
    assert.deepEqual(lookup, { '1': 'urban' });
    assert.equal('2' in lookup, false);
  });

  test('preserves unknown_pre_1975 as its own tag, not a classified tier', () => {
    const integratedIds = new Set(['1']);
    const settlementById = new Map([['1', { status: 'unknown_pre_1975' }]]);
    const lookup = buildSettlementLookup(integratedIds, settlementById);
    assert.deepEqual(lookup, { '1': 'unknown_pre_1975' });
  });

  test('omits no_valid_pixels (nothing genuine to report, same as no record)', () => {
    const integratedIds = new Set(['1']);
    const settlementById = new Map([['1', { status: 'no_valid_pixels' }]]);
    const lookup = buildSettlementLookup(integratedIds, settlementById);
    assert.deepEqual(lookup, {});
  });

  test('is correct regardless of dataset size (no hardcoded count assumption)', () => {
    const integratedIds = new Set(Array.from({ length: 500 }, (_, i) => String(i)));
    const settlementById = new Map(
      Array.from({ length: 500 }, (_, i) => [String(i), { status: 'classified', simplified: 'rural' }])
    );
    const lookup = buildSettlementLookup(integratedIds, settlementById);
    assert.equal(Object.keys(lookup).length, 500);
  });
});

describe('aggregateBySettlement', () => {
  function sighting(id) {
    return { id };
  }

  test('counts each of the 3 categories independently', () => {
    const lookup = { '1': 'urban', '2': 'urban', '3': 'rural', '4': 'suburban' };
    const result = aggregateBySettlement([sighting('1'), sighting('2'), sighting('3'), sighting('4')], lookup);
    assert.deepEqual(result.counts, { urban: 2, suburban: 1, rural: 1 });
    assert.equal(result.classified, 4);
    assert.equal(result.total, 4);
  });

  test('old 5-category codes (mixed, urban_centre) count as noData, never silently dropped', () => {
    const lookup = { '1': 'mixed', '2': 'urban_centre', '3': 'rural' };
    const result = aggregateBySettlement([sighting('1'), sighting('2'), sighting('3')], lookup);
    assert.deepEqual(Object.keys(result.counts).sort(), ['rural', 'suburban', 'urban']);
    assert.equal(result.classified, 1);
    assert.equal(result.noData, 2);
    assert.equal(result.total, 3);
  });

  test('a tier with zero sightings is a genuine zero, not missing data', () => {
    const lookup = { '1': 'urban' };
    const result = aggregateBySettlement([sighting('1')], lookup);
    assert.equal(result.counts.rural, 0);
    assert.equal(result.noData, 0); // the zero is real -- nothing was unclassifiable here
  });

  test('distinguishes missing classification (noData) from a genuine zero count', () => {
    const lookup = { '1': 'urban' };
    // id '2' has no entry in the lookup at all -- data unavailable, not a
    // "zero" for any tier.
    const result = aggregateBySettlement([sighting('1'), sighting('2')], lookup);
    assert.equal(result.classified, 1);
    assert.equal(result.noData, 1);
    assert.equal(result.total, 2);
  });

  test('excludes pre-1975 and water from every tier count, tracked separately', () => {
    const lookup = { '1': 'unknown_pre_1975', '2': 'water', '3': 'urban' };
    const result = aggregateBySettlement([sighting('1'), sighting('2'), sighting('3')], lookup);
    assert.equal(result.excludedPre1975, 1);
    assert.equal(result.excludedWater, 1);
    assert.equal(result.classified, 1);
    assert.equal(result.counts.urban, 1);
    assert.equal(result.total, 3);
  });

  test('an empty filtered sightings array aggregates to all zeros, not an error', () => {
    const result = aggregateBySettlement([], { '1': 'urban' });
    assert.equal(result.total, 0);
    assert.equal(result.classified, 0);
    for (const tier of SETTLEMENT_TIERS) assert.equal(result.counts[tier], 0);
  });
});

describe('rankSettlementTiers', () => {
  test('sorts descending by count', () => {
    const aggregate = { counts: { urban: 20, suburban: 1, rural: 15 } };
    const ranked = rankSettlementTiers(aggregate);
    assert.deepEqual(ranked.map((r) => r.tier), ['urban', 'rural', 'suburban']);
  });

  test('includes a human label for every row, and only the 3 categories', () => {
    const aggregate = { counts: { urban: 0, suburban: 0, rural: 0 } };
    const ranked = rankSettlementTiers(aggregate);
    assert.deepEqual(ranked.map((r) => r.label), ['Urban', 'Suburban', 'Rural']);
  });
});

describe('groupSettlementTiers', () => {
  test('one group per category: urban, suburban, rural', () => {
    const aggregate = { counts: { urban: 20, suburban: 1, rural: 15 } };
    assert.deepEqual(groupSettlementTiers(aggregate), [
      { key: 'urban', label: 'Urban', count: 20 },
      { key: 'suburban', label: 'Suburban', count: 1 },
      { key: 'rural', label: 'Rural', count: 15 },
    ]);
  });

  test('keeps the fixed group order whatever the counts', () => {
    const aggregate = { counts: { urban: 0, suburban: 0, rural: 99 } };
    assert.deepEqual(groupSettlementTiers(aggregate).map((g) => g.key), ['urban', 'suburban', 'rural']);
  });
});
