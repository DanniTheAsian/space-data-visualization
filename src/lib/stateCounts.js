import { feature } from "topojson-client";
import statesTopo from "us-atlas/states-10m.json";

// US-statsgrænser som GeoJSON (koordinater i [lng, lat], id = FIPS-kode)
export const STATES = feature(statesTopo, statesTopo.objects.states);

// Polygoner + bounding box pr. stat, så hvert punkt kun testes mod få stater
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

// Ray casting: er punktet inde i ringen?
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

// Inde i den ydre ring og ikke i et hul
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

// Én optælling pr. sightings-array (dvs. pr. år), så den kun beregnes én gang
const countCache = new WeakMap();

// Returnerer Map { FIPS-id -> antal observationer }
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
