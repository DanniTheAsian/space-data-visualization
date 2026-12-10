import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { isUsSighting, getHoliday, getLocalEvent, screenLaunches } from './sightingContextCatalog.js';

function sighting(overrides = {}) {
  return { id: 1, date: '2020-01-01', lat: 40.0, lng: -100.0, state: 'TX', country: 'USA', ...overrides };
}

describe('isUsSighting', () => {
  test('matches by country name', () => {
    assert.equal(isUsSighting(sighting({ country: 'United States', state: null })), true);
  });
  test('matches by US state code when country is blank', () => {
    assert.equal(isUsSighting(sighting({ country: '', state: 'ca' })), true);
  });
  test('rejects a non-US country even with a US-looking state', () => {
    assert.equal(isUsSighting(sighting({ country: 'Canada', state: 'ON' })), false);
  });
});

describe('getHoliday', () => {
  test('New Year\'s Day matches regardless of country', () => {
    const result = getHoliday(sighting({ date: '2020-01-01', country: 'Canada', state: null }));
    assert.equal(result?.title, "New Year's Day");
  });

  test('Independence Day requires a US sighting', () => {
    assert.equal(getHoliday(sighting({ date: '2020-07-04', country: 'Canada', state: null })), null);
    assert.equal(getHoliday(sighting({ date: '2020-07-04' }))?.title, 'Independence Day');
  });

  test('Memorial Day: fixed May 30 before the 1971 rule change', () => {
    assert.equal(getHoliday(sighting({ date: '1970-05-30' }))?.title, 'Memorial Day');
    assert.equal(getHoliday(sighting({ date: '1970-05-25' })), null); // last Monday that year, but pre-1971 rule doesn't use it
  });

  test('Memorial Day: last Monday of May from 1971 onward', () => {
    // 1971-05-31 was the last Monday of May 1971.
    assert.equal(getHoliday(sighting({ date: '1971-05-31' }))?.title, 'Memorial Day');
    assert.equal(getHoliday(sighting({ date: '1971-05-30' })), null);
  });

  test('Armed Forces Day did not exist before 1949', () => {
    // 3rd Saturday of May 1948 would be May 15.
    assert.equal(getHoliday(sighting({ date: '1948-05-15' })), null);
  });

  test('Juneteenth only matches from 2021 onward', () => {
    assert.equal(getHoliday(sighting({ date: '2020-06-19' })), null);
    assert.equal(getHoliday(sighting({ date: '2021-06-19' }))?.title, 'Juneteenth');
  });

  test('Veterans Day did not exist before 1919', () => {
    assert.equal(getHoliday(sighting({ date: '1918-11-11' })), null);
    assert.equal(getHoliday(sighting({ date: '1919-11-11' }))?.title, 'Veterans Day');
  });

  test('Thanksgiving: 4th Thursday of November from 1942 onward', () => {
    // Nov 26, 1942 was the 4th Thursday.
    assert.equal(getHoliday(sighting({ date: '1942-11-26' }))?.title, 'Thanksgiving');
  });

  test('Thanksgiving: last Thursday of November on/before 1938', () => {
    // Nov 24, 1938 was the last Thursday.
    assert.equal(getHoliday(sighting({ date: '1938-11-24' }))?.title, 'Thanksgiving');
  });

  test('Thanksgiving: no safe match during the 1939-1941 "Franksgiving" gap', () => {
    assert.equal(getHoliday(sighting({ date: '1940-11-21' })), null);
    assert.equal(getHoliday(sighting({ date: '1940-11-28' })), null);
  });

  test('returns null for an ordinary date', () => {
    assert.equal(getHoliday(sighting({ date: '2020-03-15' })), null);
  });
});

describe('getLocalEvent', () => {
  test('matches within radius, date window, and after startYear', () => {
    const result = getLocalEvent(sighting({ date: '2020-10-05', lat: 35.2, lng: -106.6 }));
    assert.equal(result?.title, 'Albuquerque International Balloon Fiesta');
    assert.equal(result.tier, 'confident');
  });

  test('rejects a sighting before the event\'s startYear', () => {
    const result = getLocalEvent(sighting({ date: '1970-10-05', lat: 35.2, lng: -106.6 }));
    assert.equal(result, null);
  });

  test('rejects a sighting outside the event radius', () => {
    const result = getLocalEvent(sighting({ date: '2020-10-05', lat: 50.0, lng: -106.6 }));
    assert.equal(result, null);
  });

  test('rejects a sighting outside the event date window', () => {
    const result = getLocalEvent(sighting({ date: '2020-01-05', lat: 35.2, lng: -106.6 }));
    assert.equal(result, null);
  });

  test('rejects invalid coordinates', () => {
    const result = getLocalEvent(sighting({ date: '2020-10-05', lat: null, lng: null }));
    assert.equal(result, null);
  });
});

describe('screenLaunches', () => {
  function launch(overrides = {}) {
    return { id: 'L1', title: 'Falcon 9', launchedUtc: '2020-01-01T00:00:00Z', padLat: 28.5, padLng: -80.6, ...overrides };
  }

  test('returns [] for an empty or missing launch list', () => {
    assert.deepEqual(screenLaunches(sighting(), '2020-01-01T00:30:00Z', [], 'Nighttime'), []);
    assert.deepEqual(screenLaunches(sighting(), '2020-01-01T00:30:00Z', null, 'Nighttime'), []);
  });

  test('rejects a launch that happens AFTER the sighting', () => {
    const result = screenLaunches(
      sighting({ lat: 28.5, lng: -80.6 }), '2019-12-31T23:00:00Z', [launch()], 'Nighttime');
    assert.deepEqual(result, []);
  });

  test('rejects a launch farther than the light-condition radius', () => {
    // Nighttime outer radius is 800km -- put the pad ~2000km away.
    const result = screenLaunches(
      sighting({ lat: 45.0, lng: -80.6 }), '2020-01-01T00:30:00Z', [launch()], 'Nighttime');
    assert.deepEqual(result, []);
  });

  test('within the confident distance and timing window gets confident/confident', () => {
    const result = screenLaunches(
      sighting({ lat: 28.5, lng: -80.6 }), '2020-01-01T00:30:00Z', [launch()], 'Nighttime');
    assert.equal(result.length, 1);
    assert.equal(result[0].distanceConfidence, 'confident');
    assert.equal(result[0].timeConfidence, 'confident');
    assert.equal(result[0].screenedOverlap, true);
  });

  test('within the outer but not confident distance band gets a limited distance read', () => {
    // Daylight confident radius is 150km, outer is 250km -- ~200km away.
    const farSighting = sighting({ lat: 30.3, lng: -80.6 }); // ~200km north of the pad
    const result = screenLaunches(farSighting, '2020-01-01T00:30:00Z', [launch()], 'Daylight');
    assert.equal(result.length, 1);
    assert.equal(result[0].distanceConfidence, 'limited');
  });

  test('timing past the review window but within the found window gets a limited time read', () => {
    const result = screenLaunches(
      sighting({ lat: 28.5, lng: -80.6 }), '2020-01-01T01:30:00Z', [launch()], 'Nighttime');
    assert.equal(result.length, 1);
    assert.equal(result[0].timeConfidence, 'limited');
    assert.equal(result[0].screenedOverlap, false);
  });

  test('rejects timing past the outer found-window cutoff entirely', () => {
    const result = screenLaunches(
      sighting({ lat: 28.5, lng: -80.6 }), '2020-01-01T03:00:00Z', [launch()], 'Nighttime');
    assert.deepEqual(result, []);
  });

  test('sorts multiple matches by closeness in time', () => {
    const closeLaunch = launch({ id: 'close', launchedUtc: '2020-01-01T00:20:00Z' });
    const farLaunch = launch({ id: 'far', launchedUtc: '2020-01-01T00:00:00Z' });
    const result = screenLaunches(
      sighting({ lat: 28.5, lng: -80.6 }), '2020-01-01T00:30:00Z', [farLaunch, closeLaunch], 'Nighttime');
    assert.equal(result[0].id, 'close');
  });
});
