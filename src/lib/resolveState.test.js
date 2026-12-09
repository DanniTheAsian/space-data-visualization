import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStateName, buildStateIdByName, decideStateSearchAction } from './resolveState.js';

function feature(id, name) {
  return { id, properties: { name } };
}

const FEATURES = [feature('06', 'California'), feature('48', 'Texas'), feature('36', 'New York')];

describe('normalizeStateName', () => {
  test('trims and lowercases', () => {
    assert.equal(normalizeStateName('  California  '), 'california');
  });
  test('handles null/undefined without throwing', () => {
    assert.equal(normalizeStateName(null), '');
    assert.equal(normalizeStateName(undefined), '');
  });
});

describe('buildStateIdByName', () => {
  test('maps normalized name to FIPS id', () => {
    const map = buildStateIdByName(FEATURES);
    assert.equal(map.get('california'), '06');
    assert.equal(map.get('texas'), '48');
  });
  test('empty/missing feature list produces an empty map, not a throw', () => {
    assert.equal(buildStateIdByName([]).size, 0);
    assert.equal(buildStateIdByName(undefined).size, 0);
  });
});

describe('decideStateSearchAction', () => {
  const stateIdByName = buildStateIdByName(FEATURES);

  test('selects a state when nothing is currently selected', () => {
    const result = decideStateSearchAction({ name: 'California' }, null, stateIdByName);
    assert.deepEqual(result, { action: 'select', stateId: '06' });
  });

  test('selects a different state when another one is currently selected', () => {
    const result = decideStateSearchAction({ name: 'Texas' }, { id: '06', name: 'California' }, stateIdByName);
    assert.deepEqual(result, { action: 'select', stateId: '48' });
  });

  test('re-navigates (does not toggle off) when the searched state is already selected', () => {
    const result = decideStateSearchAction({ name: 'California' }, { id: '06', name: 'California' }, stateIdByName);
    assert.deepEqual(result, { action: 'renavigate', stateId: '06' });
  });

  test('is case/whitespace insensitive when matching the already-selected state', () => {
    const result = decideStateSearchAction({ name: '  california  ' }, { id: '06', name: 'California' }, stateIdByName);
    assert.equal(result.action, 'renavigate');
  });

  test('falls back for a state with no matching selectable feature (e.g. Washington DC)', () => {
    const result = decideStateSearchAction({ name: 'District of Columbia' }, null, stateIdByName);
    assert.deepEqual(result, { action: 'fallback', stateId: null });
  });

  test('falls back for a non-state entry name that matches nothing', () => {
    const result = decideStateSearchAction({ name: 'Springfield' }, null, stateIdByName);
    assert.deepEqual(result, { action: 'fallback', stateId: null });
  });
});
