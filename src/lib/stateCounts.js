import { feature } from "topojson-client";
import statesTopo from "us-atlas/states-10m.json";

// US state borders as GeoJSON (coordinates in [lng, lat], id = FIPS code)
export const STATES = feature(statesTopo, statesTopo.objects.states);

// District of Columbia (11) and Puerto Rico (72) are not states, so the map and
// the side panel leave them out. Sightings there are still counted to them, not to a state.
export const EXCLUDED_IDS = new Set(["11", "72"]);
export const EXCLUDED_NAMES = new Set(["District of Columbia", "Puerto Rico"]);

// Only the 50 states
export const US_STATES = {
  ...STATES,
  features: STATES.features.filter((f) => !EXCLUDED_IDS.has(f.id)),
};

// Polygons + bounding box per state, so each point is only tested against a few states
const STATE_SHAPES = STATES.features.map((f) => {
  const polygons =
    f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const polygon of polygons) {
    for (const [x, y] of polygon[0]) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  return { id: f.id, polygons, bbox: [minX, minY, maxX, maxY] };
});

// Ray casting: is the point inside the ring?
function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// Inside the outer ring and not in a hole
function inPolygon(x, y, polygon) {
  if (!inRing(x, y, polygon[0])) return false;
  for (let i = 1; i < polygon.length; i++) {
    if (inRing(x, y, polygon[i])) return false;
  }
  return true;
}

function findState(lng, lat) {
  for (const s of STATE_SHAPES) {
    const [minX, minY, maxX, maxY] = s.bbox;
    if (lng < minX || lng > maxX || lat < minY || lat > maxY) continue;
    if (s.polygons.some((p) => inPolygon(lng, lat, p))) return s.id;
  }
  return null;
}

// Only the sightings inside one state (FIPS id)
export function filterByState(sightings, stateId) {
  const shape = STATE_SHAPES.find((s) => s.id === stateId);
  if (!shape) return [];

  const [minX, minY, maxX, maxY] = shape.bbox;
  return sightings.filter((s) => {
    const lat = Number(s.lat);
    const lng = Number(s.lng);
    if (!(lng >= minX && lng <= maxX && lat >= minY && lat <= maxY)) return false;
    return shape.polygons.some((p) => inPolygon(lng, lat, p));
  });
}

// One count per sightings array (i.e. per year), so it is only computed once
const countCache = new WeakMap();

// Returns Map { FIPS id -> number of sightings }
export function countByState(sightings) {
  let counts = countCache.get(sightings);
  if (counts) return counts;

  counts = new Map();
  for (const s of sightings) {
    const lat = Number(s.lat);
    const lng = Number(s.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const id = findState(lng, lat);
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  countCache.set(sightings, counts);
  return counts;
}
