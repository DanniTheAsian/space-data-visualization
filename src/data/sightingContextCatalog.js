/**
 * Small, curated shared catalogs. A date/time overlap is background context,
 * never a verified identification of what a witness saw.
 */

// Broad screening parameters, NOT a modeled rocket/plume visibility footprint.
// Radius depends on the sighting's own local light condition: a lit exhaust
// plume against a dark sky (the "twilight phenomenon") is documented as
// visible much farther than daylight smoke/contrail. Keyed on the exact
// labels produced by sighting-context-v3/build-visibility.py's solar_label().
const LAUNCH_REVIEW_RADIUS_BY_LIGHT_KM = {
  Daylight: 250,
  'Civil twilight': 800,
  'Nautical twilight': 800,
  'Astronomical twilight': 800,
  Nighttime: 800,
};
const LAUNCH_REVIEW_RADIUS_FALLBACK_KM = 500; // light condition unknown/not computed

// Tighter "confident" distance -- the routine documented range (daylight
// smoke/contrail ~150km; twilight-phenomenon routinely seen 500-800km) --
// vs. the wider bounds above, which already stretch toward the rare extreme
// case. A match inside this inner bound is shown as confident; outside it
// but still inside the outer bound above, as less confident.
const LAUNCH_CONFIDENT_RADIUS_BY_LIGHT_KM = {
  Daylight: 150,
  'Civil twilight': 500,
  'Nautical twilight': 500,
  'Astronomical twilight': 500,
  Nighttime: 500,
};
const LAUNCH_CONFIDENT_RADIUS_FALLBACK_KM = 300;

// A rocket's visible rise lasts only ~2-10 minutes, and even the twilight-phenomenon
// afterglow fully disperses within ~30 minutes under the best conditions -- 45 min
// covers that plus slack for imprecise witness-reported times.
const LAUNCH_REVIEW_HOURS_AFTER = 0.75;
// Looser window used to decide whether a launch is worth surfacing at all (as
// "limited"), applied both when a precise reported time exists (reject anything
// outside it) and as the same-day fallback otherwise. Generous buffer for
// report-time inaccuracy, but deliberately not "anywhere in the same day."
const LAUNCH_FOUND_WINDOW_HOURS = 2;

const US_STATES = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '));
const US = new Set(['US', 'USA', 'UNITED STATES', 'UNITED STATES OF AMERICA']);

export function isUsSighting(sighting) {
  const country = String(sighting?.country ?? '').trim().toUpperCase();
  if (US.has(country)) return true;
  if (country) return false;
  return US_STATES.has(String(sighting?.state ?? '').trim().toUpperCase());
}

function parseDateParts(date) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? '').slice(0, 10));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

// weekday: 0=Sunday..6=Saturday (matches Date#getUTCDay()). n: 1-based occurrence.
function nthWeekdayOfMonth(year, month, weekday, n) {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = (weekday - firstWeekday + 7) % 7;
  return 1 + offset + (n - 1) * 7;
}

function lastWeekdayOfMonth(year, month, weekday) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastWeekday = new Date(Date.UTC(year, month - 1, daysInMonth)).getUTCDay();
  return daysInMonth - ((lastWeekday - weekday + 7) % 7);
}

// 'confident' = strong direct aerial-activity signal (fireworks, drones, military
// flyovers) -- shown green. 'limited' = a busy/notable date but a weaker direct
// link to something in the sky -- shown orange. Same two-tier idea as the
// Launches distance/time confidence pills, just applied to holiday relevance.
export function getHoliday(sighting) {
  const parsed = parseDateParts(sighting?.date);
  if (!parsed) return null;
  const { year, month, day } = parsed;
  const md = month * 100 + day;
  const isUS = isUsSighting(sighting);

  if (md === 101) return {
    title: "New Year's Day",
    detail: 'Midnight fireworks and celebrations are common worldwide. No specific nearby event has been checked.',
    tier: 'confident',
  };
  if (md === 1231) return {
    title: "New Year's Eve",
    detail: 'Fireworks, lasers and sky lanterns are commonly associated with this date. No specific nearby event has been checked.',
    tier: 'confident',
  };
  if (md === 704 && isUS) return {
    title: 'Independence Day',
    detail: 'A U.S. holiday strongly associated with fireworks and drone shows. No nearby fireworks display has been independently checked.',
    tier: 'confident',
  };
  if (md === 1031 && isUS) return {
    title: 'Halloween',
    detail: 'Unusual lights, decorations and outdoor activity are common after dark. No specific local activity has been checked.',
    tier: 'confident',
  };
  // Armistice Day wasn't proclaimed until 1919 (the first anniversary of the
  // WWI armistice); nothing to match before that.
  if (md === 1111 && isUS && year >= 1919) return {
    title: 'Veterans Day',
    detail: 'Some ceremonies include military flyovers, though most observances are daytime. No specific nearby event has been checked.',
    tier: 'limited',
  };
  // The date has long been observed by Black American communities, but broad
  // festival/fireworks-scale celebration is specifically tied to its 2021
  // federal holiday status -- matching it against earlier years would
  // overstate the "activity" signal this entry claims.
  if (md === 619 && isUS && year >= 2021) return {
    title: 'Juneteenth',
    detail: 'Increasingly marked by festivals and fireworks since gaining federal holiday status in 2021.',
    tier: 'limited',
  };
  if (md === 1224) return {
    title: 'Christmas Eve',
    detail: 'Widely associated with light displays and evening gatherings, a weaker signal than fireworks-driven holidays. No specific nearby event has been checked.',
    tier: 'limited',
  };
  if (md === 1225) return {
    title: 'Christmas Day',
    detail: 'Widely associated with light displays and family gatherings, a weaker signal than fireworks-driven holidays. No specific nearby event has been checked.',
    tier: 'limited',
  };

  // Floating US holidays -- date shifts every year, so compute it for this
  // sighting's specific year rather than matching a fixed month/day.
  if (isUS) {
    // Fixed on May 30 every year until the Uniform Monday Holiday Act moved
    // it to the last Monday in May starting 1971 -- using today's rule for
    // earlier years would match the wrong date entirely, not just an
    // anachronistic label.
    const memorialDay = month === 5 && day === (year >= 1971 ? lastWeekdayOfMonth(year, 5, 1) : 30);
    if (memorialDay) return {
      title: 'Memorial Day',
      detail: 'Observed with fireworks displays and military flyovers at some ceremonies. No specific nearby event has been checked.',
      tier: 'confident',
    };
    // Didn't exist as a named observance before its 1949 inception.
    if (year >= 1949 && month === 5 && day === nthWeekdayOfMonth(year, 5, 6, 3)) return {
      title: 'Armed Forces Day',
      detail: 'Sometimes marked by military airshows and flyovers -- a direct aerial-activity signal despite being a lesser-known date. No specific nearby event has been checked.',
      tier: 'confident',
    };
    if (month === 9 && day === nthWeekdayOfMonth(year, 9, 1, 1)) return {
      title: 'Labor Day',
      detail: 'Marks the end of summer, sometimes with local fireworks and festivals. No specific nearby event has been checked.',
      tier: 'confident',
    };
    // Fixed to the 4th Thursday by law starting 1942. Before 1939 it was
    // observed on the last Thursday (usually the same day, except in years
    // with 5 Thursdays in November). 1939-1941 ("Franksgiving") had no single
    // date -- FDR moved it a week earlier and roughly half the states refused
    // to follow, so there's no one day that's safely correct to match.
    let thanksgivingDay = null;
    if (year >= 1942) thanksgivingDay = nthWeekdayOfMonth(year, 11, 4, 4);
    else if (year <= 1938) thanksgivingDay = lastWeekdayOfMonth(year, 11, 4);
    if (month === 11 && thanksgivingDay != null && day === thanksgivingDay) return {
      title: 'Thanksgiving',
      detail: 'Parades with large balloons occur in some cities, a narrower/regional signal than fireworks-driven holidays. No specific nearby event has been checked.',
      tier: 'limited',
    };
  }
  return null;
}

// Fixed annually recurring US events with a real location and a strong direct
// aerial-activity signal (balloons, night airshows, lasers/fire). Dates are
// approximate padded windows around each event's typical period -- exact
// dates shift a few days year to year, same "broad screening, not a precise
// record" spirit as the rest of this catalog. Deliberately excludes events
// with no fixed annual date/location rule (rotating host cities, festivals
// tied to a moving date) -- see DOWNLOADS_DATASETS-style writeup for why.
const LOCAL_EVENTS = [
  {
    // First (small, April) gathering was 1972; the October/fairgrounds event
    // this entry's date window describes began the following year.
    title: 'Albuquerque International Balloon Fiesta', lat: 35.1989, lng: -106.5894, radiusKm: 60,
    startMonth: 10, startDay: 1, endMonth: 10, endDay: 12, startYear: 1973,
    detail: 'Hundreds of hot-air balloons launch at dawn near Albuquerque, NM -- a strong visual match for many "glowing orb" style reports.',
  },
  {
    // Held in Rockford, IL before the 1970 move -- a different location
    // entirely, so this entry's Oshkosh coordinates don't apply earlier.
    title: 'EAA AirVenture Oshkosh', lat: 43.9844, lng: -88.5571, radiusKm: 80,
    startMonth: 7, startDay: 20, endMonth: 7, endDay: 31, startYear: 1970,
    detail: 'A major fly-in airshow near Oshkosh, WI, including night airshows with lighted aircraft formations.',
  },
  {
    // Started 1986 on Baker Beach, San Francisco -- moved to the Black Rock
    // Desert (this entry's location) in 1990.
    title: 'Burning Man', lat: 40.7864, lng: -119.2065, radiusKm: 100,
    startMonth: 8, startDay: 24, endMonth: 9, endDay: 2, startYear: 1990,
    detail: 'Lasers, fire art and illuminated structures over the open Nevada desert at night, visible from a long distance in the dark, flat terrain.',
  },
  {
    title: 'Chicago Air and Water Show', lat: 41.9119, lng: -87.6304, radiusKm: 80,
    startMonth: 8, startDay: 14, endMonth: 8, endDay: 21, startYear: 1959,
    detail: 'A military and civilian aircraft show over Lake Michigan near Chicago, IL.',
  },
  {
    // A one-off air show was held there in 1953, but continuous annual shows
    // (what this entry's recurring window represents) began in 1974.
    title: 'MCAS Miramar Air Show', lat: 32.8683, lng: -117.1428, radiusKm: 80,
    startMonth: 9, startDay: 20, endMonth: 10, endDay: 10, startYear: 1974,
    detail: 'A large military airshow (Blue Angels and others) near San Diego, CA.',
  },
  {
    title: "SUN 'n FUN Aerospace Expo", lat: 27.9889, lng: -82.0192, radiusKm: 80,
    startMonth: 3, startDay: 30, endMonth: 4, endDay: 7, startYear: 1975,
    detail: 'A major fly-in airshow and expo near Lakeland, FL.',
  },
  {
    title: 'Great Reno Balloon Race', lat: 39.5476, lng: -119.8319, radiusKm: 60,
    startMonth: 9, startDay: 5, endMonth: 9, endDay: 10, startYear: 1982,
    detail: 'Illuminated hot-air balloons launch before dawn near Reno, NV, including a pre-dawn "Glow Show."',
  },
  {
    // Indianola hosted a different (national championship) event 1970-1988;
    // the "National Balloon Classic" by that name only began in 1989.
    title: 'National Balloon Classic', lat: 41.3583, lng: -93.5574, radiusKm: 60,
    startMonth: 7, startDay: 26, endMonth: 8, endDay: 3, startYear: 1989,
    detail: 'A hot-air balloon competition and night glow near Indianola, IA.',
  },
];

// Mirrors getHoliday()'s confident/limited tiers -- all of these are a strong,
// direct visual match (balloons, lit aircraft, lasers/fire), so every entry
// here is 'confident' once it's within the event's window and radius at all.
export function getLocalEvent(sighting) {
  const parsed = parseDateParts(sighting?.date);
  if (!parsed) return null;
  const lat = Number(sighting?.lat);
  const lng = Number(sighting?.lng);
  const validCoords = sighting?.lat !== '' && sighting?.lat != null && sighting?.lng !== '' && sighting?.lng != null &&
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (!validCoords) return null;
  const md = parsed.month * 100 + parsed.day;

  for (const event of LOCAL_EVENTS) {
    if (event.startYear != null && parsed.year < event.startYear) continue;
    const startMd = event.startMonth * 100 + event.startDay;
    const endMd = event.endMonth * 100 + event.endDay;
    if (md < startMd || md > endMd) continue;
    const distanceKm = Math.round(haversineKm(lat, lng, event.lat, event.lng));
    if (distanceKm > event.radiusKm) continue;
    return { title: event.title, detail: event.detail, tier: 'confident', distanceKm };
  }
  return null;
}

// `launches` is a fetched year's launch list (see sighting-context-launches/build-launches.py),
// not a static catalog -- the caller loads the right year's file and passes it in.
export function screenLaunches(sighting, reportedUtc, launches, lightCondition) {
  if (!Array.isArray(launches) || !launches.length) return [];
  const localDate = String(sighting?.date ?? '').slice(0, 10);
  const lat = Number(sighting?.lat);
  const lng = Number(sighting?.lng);
  const validCoords = sighting?.lat !== '' && sighting?.lat != null && sighting?.lng !== '' && sighting?.lng != null &&
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const reportedMs = reportedUtc ? Date.parse(reportedUtc) : NaN;
  const hasReportedTime = Number.isFinite(reportedMs);
  const radiusKm = LAUNCH_REVIEW_RADIUS_BY_LIGHT_KM[lightCondition] ?? LAUNCH_REVIEW_RADIUS_FALLBACK_KM;
  const confidentRadiusKm = LAUNCH_CONFIDENT_RADIUS_BY_LIGHT_KM[lightCondition] ?? LAUNCH_CONFIDENT_RADIUS_FALLBACK_KM;

  const matches = [];
  for (const launch of launches) {
    const launchMs = Date.parse(launch.launchedUtc);
    if (!Number.isFinite(launchMs)) continue;

    const launchHasPad = Number.isFinite(launch.padLat) && Number.isFinite(launch.padLng);
    const distanceKm = (validCoords && launchHasPad)
      ? Math.round(haversineKm(lat, lng, launch.padLat, launch.padLng))
      : undefined;
    // Once a real distance is known, a launch on the other side of the world
    // is never relevant -- reject it outright instead of just marking it
    // non-overlapping (otherwise it can still surface as the "closest in
    // time" match regardless of how far away it actually was).
    if (distanceKm != null && distanceKm > radiusKm) continue;

    let diffHours = null;
    if (hasReportedTime) {
      diffHours = (reportedMs - launchMs) / 3600000;
      // A sighting can never be explained by a launch that hasn't happened
      // yet -- reject anything where the sighting precedes the launch, in
      // either confidence tier, not just the stricter "available" one below.
      if (diffHours < 0 || diffHours > LAUNCH_FOUND_WINDOW_HOURS) continue;
    } else if (String(launch.launchedUtc).slice(0, 10) !== localDate) {
      continue;
    }
    const screenedOverlap = distanceKm != null && diffHours != null &&
      diffHours >= 0 && diffHours <= LAUNCH_REVIEW_HOURS_AFTER;
    // Independent confidence reads for distance and time, shown separately in
    // the UI -- "confident" is the routine documented range, "limited" is
    // still within the outer bound but closer to the rare extreme case.
    const distanceConfidence = distanceKm == null ? null : distanceKm <= confidentRadiusKm ? 'confident' : 'limited';
    const timeConfidence = diffHours == null ? null
      : (diffHours >= 0 && diffHours <= LAUNCH_REVIEW_HOURS_AFTER) ? 'confident' : 'limited';
    matches.push({ ...launch, screenedOverlap, diffHours, distanceKm, distanceConfidence, timeConfidence });
  }
  matches.sort((a, b) => Math.abs(a.diffHours ?? 0) - Math.abs(b.diffHours ?? 0));
  return matches;
}

function haversineKm(aLat, aLng, bLat, bLng) {
  const toRad = Math.PI / 180;
  const dLat = (bLat - aLat) * toRad;
  const dLng = (bLng - aLng) * toRad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
