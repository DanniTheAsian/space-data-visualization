import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  AttributionControl,
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";
import { createClusterWorkerClient } from "./clusterWorkerClient";
import { shapeIconUrl, shapeSvgs } from "../lib/shapeIcons";
import { US_STATES } from "../lib/stateCounts";
import { buildStateIdByName } from "../lib/resolveState";
import HeatmapLayer from "./HeatmapLayer";
import LocationSearch from "./LocationSearch";
import MapFilters from "./MapFilters";
import MapYearControl from "./MapYearControl";
import Header from "./Header";
import { LAST_YEAR, MAP_FIRST_YEAR } from "../lib/period";
import SightingWindow from "./SightingWindow";
import CoincidentSightingsBrowser from "./CoincidentSightingsBrowser";
import "./SightingPopup.css";
import StateLayer, { stateBounds } from "./StateLayer";
import { COLORS } from "../theme";

// Static for the lifetime of the module -- US_STATES never changes at
// runtime, so this lookup (searched-state name -> Danni's FIPS state id)
// only needs to be built once, not per render.
const STATE_ID_BY_NAME = buildStateIdByName(US_STATES.features);

// Map boundaries
const USA_BOUNDS = [
  [24, -125],
  [49.5, -66.5],
];

const MAX_BOUNDS = [
  [10, -180],
  [75, -50],
];

const MAP_MAX_ZOOM = 16;

// Supercluster settings. maxZoom matches the library's own default/demo
// (Mapbox's "6 million points in Leaflet" showcase uses 16) -- clustering
// should keep helping almost all the way to max zoom, not switch off early.
const CLUSTER_MAX_ZOOM = 10;
const CLUSTER_RADIUS = 150;
// Fewer sightings than this are never merged into a cluster; they show as
// individual points instead.
const CLUSTER_MIN_POINTS = 10;
// Clusters and stacks with more sightings than this zoom in when clicked
// instead of opening a list of sightings.
const LIST_MAX_SIGHTINGS = 20;
// Larger merge radius the further in you zoom, so close-up views don't fill
// up with lots of small clusters (roughly halves the clusters in view at zoom
// 6-10 in dense areas like Chicago or LA). Zoom 5 and out keep CLUSTER_RADIUS.
const CLUSTER_RADIUS_BY_ZOOM = { 5: CLUSTER_RADIUS, 6: 210, 7: 250, 8: 280, 9: 300, 10: 320 };

// Every sighting in this dataset is only ever "city" location precision, not
// a street address -- a plain approximate-area circle is honest about that,
// unlike a real municipal boundary (which would answer a different question:
// legal city limits, not geocoding uncertainty). One flat radius since we
// have no per-location precision data to vary it meaningfully.
const APPROX_LOCATION_RADIUS_M = 5000;
const APPROX_CIRCLE_PANE = "approx-location";
// Zoom level a clicked sighting is brought to: close enough that the
// approximate-location circle fills a good part of the map. Never zooms out.
const SIGHTING_FOCUS_ZOOM = 11;

// Dense cities can put far more than this many individual (non-cluster)
// points in view at once past CLUSTER_MAX_ZOOM -- cap how many render, and
// reveal them this many at a time across animation frames.
const MAX_INDIVIDUAL_MARKERS = 400;
const MARKER_RENDER_CHUNK = 80;

const ICON_SIZE = 22;
const EMPTY_SIGHTINGS = [];

// Separate caches for individual UFO icons and cluster icons
const shapeIconCache = new Map();
const clusterIconCache = new Map();

function getShapeIcon(shape) {
  const normalized = String(shape || "unknown").trim().toLowerCase();
  const key = shapeSvgs[normalized] ? normalized : "unknown";

  if (shapeIconCache.has(key)) return shapeIconCache.get(key);

  const icon = L.icon({
    iconUrl: shapeIconUrl(key),
    iconSize: [ICON_SIZE, ICON_SIZE],
    iconAnchor: [ICON_SIZE / 2, ICON_SIZE / 2],
    popupAnchor: [0, -ICON_SIZE / 2],
    className: `ufo-icon ufo-${key}`,
  });

  shapeIconCache.set(key, icon);
  return icon;
}

function getSightingShape(s, nuforcById) {
  const report = nuforcById.get(String(s.id).trim());
  return report?.shape || s.shape || "unknown";
}

// Load extra NUFORC details only for the sighting that is clicked
function enrichSighting(s, nuforcById) {
  const report = nuforcById.get(String(s.id).trim());

  return {
    ...s,
    ...report,
    id: s.id,
    lat: Number(s.lat),
    lng: Number(s.lng),
    date: s.date,
    year: s.year,
    shape: report?.shape || s.shape,
    city: report?.city ?? s.city ?? null,
    state: report?.state ?? s.state ?? null,
    country: report?.country ?? s.country ?? null,
    summary: report?.summary ?? s.summary ?? null,
    explanation: report?.explanation ?? s.explanation ?? null,
    reportedAt: report?.reportedAt ?? s.reportedAt ?? null,
    mediaIncluded: report?.mediaIncluded ?? s.mediaIncluded ?? false,
    href: report?.href ?? s.href ?? null,
  };
}

function getView(map) {
  const bounds = map.getBounds().pad(0.2);
  return {
    bbox: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
    zoom: Math.round(map.getZoom()),
  };
}

// Breathing room kept between an open popup and the map edges / controls on
// top of the map. The map only pans when the popup would not fit inside this,
// so a click well within view never moves it.
const POPUP_PAN_PADDING = L.point(24, 24);
// Space the popup needs beyond its content: tip, wrapper padding, marker
// offset and the pan padding above/below.
const POPUP_CHROME_HEIGHT = 110;

// Leaflet only notices window resizes. The map also changes size when the
// side panel folds in or out, so tell Leaflet whenever its box changes.
function MapResizeWatcher() {
  const map = useMap();
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    let raf = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      // Keeps the same centre, so the view stays put as the map widens.
      raf = requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    });
    observer.observe(map.getContainer());
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [map]);
  return null;
}

// Caps the popup's scrollable content to the map's height (not the window's),
// so a popup on a short map is never taller than the map itself.
function usePopupMaxHeight(map) {
  useEffect(() => {
    const container = map.getContainer();
    const apply = () => {
      const maxH = Math.max(160, map.getSize().y - POPUP_CHROME_HEIGHT);
      container.style.setProperty("--popup-max-h", `${maxH}px`);
    };
    apply();
    map.on("resize", apply);
    return () => map.off("resize", apply);
  }, [map]);
}

// Smallest distance from the point to the popup's edge: half the marker icon
// plus room for the tip.
const POPUP_MIN_GAP = ICON_SIZE / 2 + 13;
// Tip room kept outside the approximate-location circle, so the popup never
// covers it and its tip points at the circle's edge.
const POPUP_CIRCLE_GAP = 14;
// Leaflet's tip margin below a popup that opens above its point.
const POPUP_TIP_MARGIN = 20;

// Distance (px) from the point to the popup's edge at the current zoom: just
// outside the approximate-location circle drawn around the sighting.
function popupGap(map, latlng, radiusMeters, zoom = map.getZoom()) {
  if (!radiusMeters) return POPUP_MIN_GAP;
  const bounds = L.latLng(latlng).toBounds(radiusMeters * 2);
  const ne = map.project(bounds.getNorthEast(), zoom);
  const sw = map.project(bounds.getSouthWest(), zoom);
  const radiusPx = Math.max(Math.abs(ne.x - sw.x), Math.abs(ne.y - sw.y)) / 2;
  return Math.max(POPUP_MIN_GAP, radiusPx + POPUP_CIRCLE_GAP);
}
const PLACEMENTS = ["top", "right", "left", "bottom"];
// A new popup is shown once its content has not changed size for this long
// (its sighting context loads after it opens), and at the latest after
// POPUP_MAX_WAIT_MS.
const POPUP_SETTLE_MS = 120;
const POPUP_MAX_WAIT_MS = 700;

// Popup offset (relative to the point) for each placement. Leaflet anchors a
// popup by its bottom-centre, so `y` is where its bottom edge lands and `x`
// shifts its centre. The `--side`/`--bottom` classes drop Leaflet's 20px
// tip margin, so the sizes below are the popup box itself.
function placementOffset(placement, w, h, gap) {
  switch (placement) {
    case "right": return L.point(w / 2 + gap, h / 2);
    case "left": return L.point(-(w / 2 + gap), h / 2);
    case "bottom": return L.point(0, h + gap);
    default: return L.point(0, POPUP_TIP_MARGIN - gap);
  }
}

// Controls that sit on top of the map and must never cover the popup.
const MAP_OVERLAY_SELECTORS = [
  ".us-location-search-input-wrap",
  ".map-year-button",
  ".map-header",
  ".leaflet-control-zoom",
];

// Rectangles (map container coordinates, padding included) of the controls
// floating over the map, e.g. the location search field.
function getMapObstacles(map) {
  const container = map.getContainer();
  const base = container.getBoundingClientRect();
  const pad = POPUP_PAN_PADDING;
  const obstacles = [];
  for (const selector of MAP_OVERLAY_SELECTORS) {
    const el = container.querySelector(selector);
    const r = el?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) continue;
    obstacles.push({
      left: r.left - base.left - pad.x,
      top: r.top - base.top - pad.y,
      right: r.right - base.left + pad.x,
      bottom: r.bottom - base.top + pad.y,
    });
  }
  return obstacles;
}

// Pixels the box would have to move to get clear of the obstacle (0 if they
// don't overlap).
function obstacleOverlap(box, o) {
  const x = Math.min(box.left + box.w, o.right) - Math.max(box.left, o.left);
  const y = Math.min(box.top + box.h, o.bottom) - Math.max(box.top, o.top);
  return x > 0 && y > 0 ? Math.min(x, y) : 0;
}

// Where the popup box (without its tip) lands, in map container coordinates,
// when it opens on this side of the point. Mirrors placementOffset.
function placementRect(placement, point, w, h, gap) {
  if (placement === "top") return { left: point.x - w / 2, top: point.y - gap - h, w, h };
  if (placement === "bottom") return { left: point.x - w / 2, top: point.y + gap, w, h };
  if (placement === "right") return { left: point.x + gap, top: point.y - h / 2, w, h };
  return { left: point.x - gap - w, top: point.y - h / 2, w, h };
}

// How much of the popup would be cut off (in px) by the map edges, padding
// included, or hidden under a control, if it opened on this side of the point.
function placementOverflow(placement, point, size, w, h, gap, obstacles) {
  const pad = POPUP_PAN_PADDING;
  const box = placementRect(placement, point, w, h, gap);
  const over = (a, b) => Math.max(0, b - a);
  let overflow = over(box.left, pad.x) + over(size.x - pad.x, box.left + w) +
    over(box.top, pad.y) + over(size.y - pad.y, box.top + h);
  for (const o of obstacles) overflow += obstacleOverlap(box, o);
  return overflow;
}

function choosePlacement(map, latlng, w, h, gap, current, obstacles) {
  const point = map.latLngToContainerPoint(latlng);
  const size = map.getSize();
  // Keep the current side while it still fits, so a popup doesn't jump around
  // when its content grows.
  if (current && placementOverflow(current, point, size, w, h, gap, obstacles) === 0) return current;
  let best = PLACEMENTS[0], bestOverflow = Infinity;
  for (const placement of PLACEMENTS) {
    const overflow = placementOverflow(placement, point, size, w, h, gap, obstacles);
    if (overflow < bestOverflow) { best = placement; bestOverflow = overflow; }
  }
  return best;
}

// How far to pan the map (same sign as map.panBy: positive moves the popup
// left/up) so the box sits inside the map edges and clear of every control.
function popupPanOffset(box, size, obstacles) {
  const pad = POPUP_PAN_PADDING;
  let dx = 0, dy = 0;
  if (box.left + box.w + pad.x > size.x) dx = box.left + box.w + pad.x - size.x;
  if (box.left - dx < pad.x) dx = box.left - pad.x;
  if (box.top + box.h + pad.y > size.y) dy = box.top + box.h + pad.y - size.y;
  if (box.top - dy < pad.y) dy = box.top - pad.y;

  for (const o of obstacles) {
    const moved = { ...box, left: box.left - dx, top: box.top - dy };
    if (!obstacleOverlap(moved, o)) continue;
    // Slide the popup just past the control's nearest edge (above, below,
    // left or right of it), taking the smallest move that still fits the map.
    // Negative values move the popup down/right, as with map.panBy.
    const moves = [
      { x: 0, y: moved.top - o.bottom },             // below the control
      { x: 0, y: moved.top + moved.h - o.top },      // above it
      { x: moved.left - o.right, y: 0 },             // right of it
      { x: moved.left + moved.w - o.left, y: 0 },    // left of it
    ];
    const fits = (m) =>
      moved.left - m.x >= pad.x && moved.left - m.x + moved.w <= size.x - pad.x &&
      moved.top - m.y >= pad.y && moved.top - m.y + moved.h <= size.y - pad.y;
    const dist = (m) => Math.abs(m.x) + Math.abs(m.y);
    const candidates = moves.filter(fits);
    const best = (candidates.length ? candidates : moves)
      .reduce((a, b) => (dist(b) < dist(a) ? b : a));
    dx += best.x;
    dy += best.y;
  }
  return L.point(dx, dy);
}

// Opens the popup on the side of the point with the most room (above, beside
// or below), then pans the map only if it still doesn't fit. Re-runs when the
// content resizes (e.g. sighting context loading after open), so the whole
// popup stays on screen.
// `radiusMeters` is the approximate-location circle around the point; the
// popup opens just outside it so the circle stays visible.
function useSmartPopupPlacement(popupRef, map, radiusMeters, deps) {
  useEffect(() => {
    const popup = popupRef.current;
    const container = popup?.getElement?.();
    const node = container?.querySelector(".leaflet-popup-content");
    if (!popup || !node) return;
    let placement = null;

    // The popup stays invisible until its content has finished loading and it
    // sits in its final spot (after any pan the map needed), then fades in.
    // While the map zooms it is hidden, and shown again once placed for the
    // new zoom.
    let shown = false;
    let shownHeight = 0;
    let panEndHandler = null;
    let settleTimer = 0;
    let maxWaitTimer = 0;
    let raf = 0;

    const clearPanWait = () => {
      if (panEndHandler) map.off("moveend", panEndHandler);
      panEndHandler = null;
    };
    const hide = () => {
      shown = false;
      clearPanWait();
      container.classList.remove("is-placed");
    };

    // Pan the map if the popup doesn't fit, then run `done` once it stands still.
    const panIntoView = (w, h, gap, done) => {
      const point = map.latLngToContainerPoint(popup.getLatLng());
      const box = placementRect(placement, point, w, h, gap);
      const pan = popupPanOffset(box, map.getSize(), getMapObstacles(map));
      clearPanWait();
      if (pan.x || pan.y) {
        panEndHandler = () => { panEndHandler = null; done?.(); };
        map.once("moveend", panEndHandler);
        map.panBy(pan, { animate: true });
      } else {
        done?.();
      }
    };

    // Choose the side, place the popup there and fade it in.
    const reveal = () => {
      clearTimeout(settleTimer);
      clearTimeout(maxWaitTimer);
      if (!popup.isOpen()) return;
      const w = container.offsetWidth;
      const h = container.offsetHeight;
      const gap = popupGap(map, popup.getLatLng(), radiusMeters);
      placement = choosePlacement(map, popup.getLatLng(), w, h, gap, placement, getMapObstacles(map));
      for (const p of PLACEMENTS) {
        container.classList.toggle(`ufo-popup--${p}`, p === placement);
      }
      popup.options.offset = placementOffset(placement, w, h, gap);
      // Leaflet's own autoPan stays off: it only knows the map edges, not the
      // controls on top of the map, so the pan is worked out here instead.
      popup.update();
      panIntoView(w, h, gap, () => {
        shown = true;
        shownHeight = h;
        container.classList.add("is-placed");
      });
    };

    // Content changed size while visible: keep the popup on the same side and
    // keep its top edge where it is (side popups would otherwise re-centre),
    // only panning the map if it no longer fits.
    const adjust = () => {
      if (!shown || !popup.isOpen()) return;
      const w = container.offsetWidth;
      const h = container.offsetHeight;
      const gap = popupGap(map, popup.getLatLng(), radiusMeters);
      const offset = placementOffset(placement, w, h, gap);
      if (placement === "left" || placement === "right") offset.y = h - shownHeight / 2;
      popup.options.offset = offset;
      popup.update();
      const point = map.latLngToContainerPoint(popup.getLatLng());
      // Popups above the point keep Leaflet's tip margin below the box.
      const margin = placement === "top" ? POPUP_TIP_MARGIN : 0;
      const box = { left: point.x + offset.x - w / 2, top: point.y + offset.y - margin - h, w, h };
      const pan = popupPanOffset(box, map.getSize(), getMapObstacles(map));
      if (pan.x || pan.y) map.panBy(pan, { animate: true });
    };

    // Wait until the content stops growing (sighting context loads after the
    // popup opens), but never longer than POPUP_MAX_WAIT_MS.
    const scheduleReveal = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(reveal, POPUP_SETTLE_MS);
    };
    scheduleReveal();
    maxWaitTimer = setTimeout(reveal, POPUP_MAX_WAIT_MS);

    const onZoomStart = () => {
      clearTimeout(settleTimer);
      clearTimeout(maxWaitTimer);
      hide();
    };
    map.on("zoomstart", onZoomStart);
    map.on("zoomend", reveal);

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      if (!shown) {
        if (!panEndHandler) scheduleReveal();
        return;
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(adjust);
    });
    observer?.observe(node);

    return () => {
      clearTimeout(settleTimer);
      clearTimeout(maxWaitTimer);
      cancelAnimationFrame(raf);
      clearPanWait();
      map.off("zoomstart", onZoomStart);
      map.off("zoomend", reveal);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// Ring diameters (px) for the clusters in view: the cluster with the most
// sightings gets CLUSTER_MAX_SIZE, the others scale down from it by area.
const CLUSTER_MIN_SIZE = 28;
const CLUSTER_MAX_SIZE = 110;
// Gap kept between neighbouring rings.
const CLUSTER_RING_GAP = 6;

// Ring sizes for all clusters in view, in pixels at the current zoom.
// The ring's area follows the number of sightings (relative to the biggest
// cluster in view), so busy areas get visibly bigger rings than quiet ones.
// Rings never overlap: where two would touch, the distance between them is
// shared in proportion to their sizes, so the busier one stays the bigger.
// Returns [{ feature, size }] in the same order as `features`.
function clusterRings(map, features) {
  const maxCount = Math.max(1, ...features.map((f) => f.properties.point_count));
  const rings = features.map((feature) => {
    const [lng, lat] = feature.geometry.coordinates;
    const share = Math.sqrt(feature.properties.point_count / maxCount);
    return {
      feature,
      center: map.latLngToContainerPoint([lat, lng]),
      radius: (CLUSTER_MIN_SIZE + (CLUSTER_MAX_SIZE - CLUSTER_MIN_SIZE) * share) / 2,
    };
  });

  return rings.map((ring, i) => {
    let radius = ring.radius;
    for (let j = 0; j < rings.length; j++) {
      if (j === i) continue;
      const other = rings[j];
      const d = Math.hypot(other.center.x - ring.center.x, other.center.y - ring.center.y);
      if (ring.radius + other.radius + CLUSTER_RING_GAP <= d) continue;
      // Too close: split the free distance in proportion to the wanted sizes.
      const fair = (d - CLUSTER_RING_GAP) * (ring.radius / (ring.radius + other.radius));
      radius = Math.min(radius, fair);
    }
    return { feature: ring.feature, size: Math.max(8, Math.round(radius * 2)) };
  });
}

// Sightings closer than this (px, at the current zoom) cover each other's
// icons, so they are shown together as one small stack ring instead.
const STACK_DISTANCE = ICON_SIZE * 0.75;
const STACK_SIZE = 30;

// Splits the individual points in view into singles and stacks of points that
// lie on top of each other. Uses a pixel grid so it stays fast with many
// points. Returns { singles: [feature], stacks: [{ lat, lng, members }] }.
function stackPoints(map, features) {
  const cells = new Map();
  const groups = [];
  for (const feature of features) {
    const [lng, lat] = feature.geometry.coordinates;
    const p = map.latLngToContainerPoint([lat, lng]);
    const cx = Math.floor(p.x / STACK_DISTANCE);
    const cy = Math.floor(p.y / STACK_DISTANCE);
    let group = null;
    for (let dx = -1; dx <= 1 && !group; dx++) {
      for (let dy = -1; dy <= 1 && !group; dy++) {
        for (const g of cells.get(`${cx + dx},${cy + dy}`) ?? []) {
          if (Math.hypot(g.p.x - p.x, g.p.y - p.y) <= STACK_DISTANCE) { group = g; break; }
        }
      }
    }
    if (group) {
      group.features.push(feature);
    } else {
      group = { p, lat, lng, features: [feature] };
      groups.push(group);
      const key = `${cx},${cy}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(group);
    }
  }

  const singles = [];
  const stacks = [];
  for (const g of groups) {
    if (g.features.length === 1) singles.push(g.features[0]);
    else stacks.push({ lat: g.lat, lng: g.lng, members: g.features.map((f) => f.properties) });
  }
  return { singles, stacks };
}

function clusterIcon(size) {
  // Round to 2px so the cache stays small while zooming.
  const key = Math.round(size / 2) * 2;
  let icon = clusterIconCache.get(key);

  if (!icon) {
    icon = L.divIcon({
      html: "<div></div>",
      className: "ufo-cluster",
      iconSize: [key, key],
    });
    clusterIconCache.set(key, icon);
  }

  return icon;
}

function ClusteredSightings({ sightings, onSelect, nuforcById, focusRequest, duplicateOf }) {
  const map = useMap();
  const [view, setView] = useState(() => getView(map));

  useMapEvents({
    moveend: () => setView(getView(map)),
  });

  // Supercluster indexing/queries run in a Web Worker, off the main thread --
  // per Mapbox's own Supercluster writeup, this is how the initial index
  // build avoids blocking map rendering even for large point counts.
  const workerRef = useRef(null);
  useEffect(() => {
    const client = createClusterWorkerClient();
    workerRef.current = client;
    return () => client.terminate();
  }, []);

  const [loadGeneration, setLoadGeneration] = useState(0);
  useEffect(() => {
    const points = [];
    for (const s of sightings) {
      const lat = Number(s.lat);
      const lng = Number(s.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      points.push({
        type: "Feature",
        properties: s,
        // GeoJSON uses [longitude, latitude]
        geometry: { type: "Point", coordinates: [lng, lat] },
      });
    }
    let cancelled = false;
    workerRef.current
      ?.load(points, {
        radius: CLUSTER_RADIUS,
        radiusByZoom: CLUSTER_RADIUS_BY_ZOOM,
        maxZoom: CLUSTER_MAX_ZOOM,
        minPoints: CLUSTER_MIN_POINTS,
        extent: true,
      })
      .then(() => { if (!cancelled) setLoadGeneration((n) => n + 1); });
    return () => { cancelled = true; };
  }, [sightings]);

  const [features, setFeatures] = useState([]);
  useEffect(() => {
    if (!loadGeneration) return;
    let cancelled = false;
    workerRef.current.getClusters(view.bbox, view.zoom).then((clusters) => {
      if (!cancelled) setFeatures(clusters);
    });
    return () => { cancelled = true; };
  }, [loadGeneration, view]);

  // Past CLUSTER_MAX_ZOOM, dense cities can put thousands of individual
  // markers in view at once -- that many real Leaflet DOM markers created in
  // one synchronous pass is what actually causes the lag. Cluster bubbles
  // themselves stay uncapped (there are never many of those at once); only
  // uncapped individual points are capped and revealed progressively.
  const clusterFeatures = useMemo(() => features.filter((f) => f.properties.cluster), [features]);
  // Pixel sizes depend on the zoom; `features` is refetched for every view.
  const rings = useMemo(() => clusterRings(map, clusterFeatures), [map, clusterFeatures]);
  // Points lying on top of each other become one small stack ring; the rest
  // are drawn as individual markers.
  const { singles: pointFeatures, stacks } = useMemo(() => {
    const { singles, stacks: rawStacks } = stackPoints(
      map,
      features.filter((f) => !f.properties.cluster)
    );
    const stacks = [];
    for (const stack of rawStacks) {
      // Flagged duplicate reports aren't counted twice in a stack
      const members = stack.members.filter((s) => !duplicateOf.has(String(s.id)));
      if (members.length > 1) {
        stacks.push({ ...stack, members });
      } else {
        // Only duplicates of one report: show it as a single point
        const keep = members[0] ?? stack.members[0];
        singles.push({ type: "Feature", properties: keep, geometry: { type: "Point", coordinates: [stack.lng, stack.lat] } });
      }
    }
    return { singles, stacks };
  }, [map, features, duplicateOf]);
  const cappedPointFeatures = useMemo(
    () => pointFeatures.slice(0, MAX_INDIVIDUAL_MARKERS),
    [pointFeatures]
  );
  const overflowCount = Math.max(0, pointFeatures.length - MAX_INDIVIDUAL_MARKERS);

  function openStack(stack) {
    // Big stacks only zoom in (see LIST_MAX_SIGHTINGS), unless the points
    // sit on exactly the same spot or the map can't zoom further: then no
    // amount of zooming separates them, so the list is the only way in.
    const samePlace = stack.members.every(
      (s) => Number(s.lat) === Number(stack.members[0].lat) && Number(s.lng) === Number(stack.members[0].lng)
    );
    if (stack.members.length > LIST_MAX_SIGHTINGS && !samePlace && map.getZoom() < MAP_MAX_ZOOM) {
      map.flyTo([stack.lat, stack.lng], Math.min(map.getZoom() + 2, MAP_MAX_ZOOM), { duration: 0.5 });
      return;
    }
    setPopup({
      sightingsRef: sightings,
      type: "list",
      position: [stack.lat, stack.lng],
      sightings: [...stack.members].sort((a, b) => String(b.date).localeCompare(String(a.date))),
    });
  }

  // Reveal the capped markers in small batches across animation frames
  // instead of all at once, so settling on a new view doesn't freeze the
  // browser for a moment.
  const [visibleCount, setVisibleCount] = useState(0);
  useEffect(() => {
    setVisibleCount(0);
    if (!cappedPointFeatures.length) return;
    let cancelled = false;
    let count = 0;
    let raf;
    function step() {
      if (cancelled) return;
      count = Math.min(count + MARKER_RENDER_CHUNK, cappedPointFeatures.length);
      setVisibleCount(count);
      if (count < cappedPointFeatures.length) raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return () => { cancelled = true; cancelAnimationFrame(raf); };
  }, [cappedPointFeatures]);
  const visiblePointFeatures = cappedPointFeatures.slice(0, visibleCount);

  // Keep only the popup belonging to the current sightings array
  const [popup, setPopup] = useState(null);
  const lastHandledFocus = useRef(null);
  useEffect(() => {
    if (!focusRequest || lastHandledFocus.current === focusRequest) return;
    const source = focusRequest.sighting;
    const lat = Number(source?.lat), lng = Number(source?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    lastHandledFocus.current = focusRequest;
    const selected = enrichSighting(source, nuforcById);
    setPopup({ sightingsRef: sightings, type: 'sighting', position: [lat, lng], sighting: selected });
    onSelect?.(selected);
  }, [focusRequest, sightings, map, nuforcById, onSelect]);
  const activePopup = popup?.sightingsRef === sightings ? popup : null;
  const popupRef = useRef(null);
  // The approximate-location circle gets its own SVG pane above the states
  // pane (450), so it can catch clicks before the state does. The pane itself
  // ignores the pointer; only the circle's path takes clicks.
  const approxCircleRenderer = useMemo(() => {
    if (!map.getPane(APPROX_CIRCLE_PANE)) {
      const pane = map.createPane(APPROX_CIRCLE_PANE);
      pane.style.zIndex = 460;
      pane.style.pointerEvents = "none";
    }
    return L.svg({ pane: APPROX_CIRCLE_PANE });
  }, [map]);
  usePopupMaxHeight(map);
  useSmartPopupPlacement(popupRef, map, APPROX_LOCATION_RADIUS_M, [activePopup]);

  // Bumped on every click, so a fly-in that gets interrupted by a newer click
  // doesn't open its (now outdated) popup when it finishes.
  const openToken = useRef(0);

  function openSighting(s) {
    const enriched = enrichSighting(s, nuforcById);
    onSelect?.(enriched);
    const position = [enriched.lat, enriched.lng];
    const show = () => setPopup({
      sightingsRef: sightings,
      type: "sighting",
      position,
      sighting: enriched,
    });

    // Zoom in on the sighting first and open the popup once the map has
    // stopped, so the popup is placed against the final view.
    const token = ++openToken.current;
    const zoom = Math.max(map.getZoom(), SIGHTING_FOCUS_ZOOM);
    setPopup(null);
    map.once("moveend", () => {
      if (openToken.current === token) show();
    });
    map.flyTo(position, zoom, { duration: 0.6 });
  }

  async function handleClusterClick(props, lat, lng) {
    const clusterId = props.cluster_id;
    const expansionZoom = await workerRef.current.getClusterExpansionZoom(clusterId);

    if (expansionZoom <= CLUSTER_MAX_ZOOM) {
      // One click zooms in until at least one of the cluster's sightings
      // shows as its own point, instead of splitting it one level at a time.
      // (view.zoom: the zoom the cluster was fetched at, so its outliers,
      // already shown on their own, are skipped.)
      const first = await workerRef.current.getFirstPointZoom(clusterId, view.zoom);
      const zoom = Math.min(first?.zoom ?? expansionZoom, MAP_MAX_ZOOM);
      // Centre on the whole cluster when it fits in view at that zoom;
      // otherwise on that first point, so it is on screen.
      let center = [lat, lng];
      const { minLat, maxLat, minLng, maxLng } = props;
      if ([minLat, maxLat, minLng, maxLng].every(Number.isFinite)) {
        const bounds = L.latLngBounds([minLat, minLng], [maxLat, maxLng]);
        if (map.getBoundsZoom(bounds, false, L.point(80, 80)) >= zoom) {
          center = bounds.getCenter();
        } else if (Number.isFinite(first?.lat) && Number.isFinite(first?.lng)) {
          center = [first.lat, first.lng];
        }
      }
      map.flyTo(center, zoom, { duration: 0.6 });
      return;
    }

    // Big clusters only zoom in, never open a list: zoom to where clustering
    // stops, where they become individual points (or small stacks).
    if (props.point_count > LIST_MAX_SIGHTINGS) {
      map.flyTo([lat, lng], Math.min(CLUSTER_MAX_ZOOM + 1, MAP_MAX_ZOOM), { duration: 0.6 });
      return;
    }

    // Coincident sightings cannot split further: show a list instead.
    // Drop flagged duplicate-signature ids from this display-only count/list
    // -- they're still fully present on the map and individually viewable,
    // just not double-counted here (see duplicateOf's loader above).
    const leaves = await workerRef.current.getLeaves(clusterId, Infinity);
    setPopup({
      sightingsRef: sightings,
      type: "list",
      position: [lat, lng],
      sightings: leaves
        .map((feature) => feature.properties)
        .filter((s) => !duplicateOf.has(String(s.id)))
        .sort((a, b) => String(b.date).localeCompare(String(a.date))),
    });
  }

  return (
    <>
      {rings.map(({ feature, size }) => {
        const [lng, lat] = feature.geometry.coordinates;
        const props = feature.properties;
        return (
          <Marker
            key={`c-${props.cluster_id}`}
            position={[lat, lng]}
            icon={clusterIcon(size)}
            // Individual sightings stay above the rings
            zIndexOffset={-10000}
            eventHandlers={{
              click: () => handleClusterClick(props, lat, lng),
            }}
          >
            {/* Hover label with the number of sightings in the cluster */}
            {/* Follows the cursor: rings can be large */}
            <Tooltip
              sticky
              direction="top"
              offset={[0, -14]}
              className="ufo-cluster-tooltip"
            >
              {props.point_count.toLocaleString("en-US")}{" "}
              {props.point_count === 1 ? "sighting" : "sightings"}
            </Tooltip>
          </Marker>
        );
      })}

      {stacks.map((stack) => (
        <Marker
          key={`s-${stack.members[0].id}-${stack.members.length}`}
          position={[stack.lat, stack.lng]}
          icon={clusterIcon(STACK_SIZE)}
          zIndexOffset={-5000}
          eventHandlers={{ click: () => openStack(stack) }}
        >
          <Tooltip sticky direction="top" offset={[0, -14]} className="ufo-cluster-tooltip">
            {stack.members.length.toLocaleString("en-US")} sightings
          </Tooltip>
        </Marker>
      ))}

      {visiblePointFeatures.map((feature) => {
        const [lng, lat] = feature.geometry.coordinates;
        const props = feature.properties;
        const shape = getSightingShape(props, nuforcById);

        return (
          <Marker
            key={props.id}
            position={[lat, lng]}
            icon={getShapeIcon(shape)}
            eventHandlers={{ click: () => openSighting(props) }}
          />
        );
      })}

      {overflowCount > 0 && (
        <div className="cluster-overflow-badge">
          +{overflowCount.toLocaleString('en-US')} more · zoom in
        </div>
      )}

            {activePopup?.type === 'sighting' &&
        !visiblePointFeatures.some((f) =>
          String(f.properties.id) === String(activePopup.sighting.id)) && (
          <Marker
            key={'focus-' + activePopup.sighting.id}
            position={activePopup.position}
            icon={getShapeIcon(getSightingShape(activePopup.sighting, nuforcById))}
            zIndexOffset={1000}
            // Without a handler the click falls through to the map, which clears
            // the selected state and zooms all the way out
            eventHandlers={{ click: () => openSighting(activePopup.sighting) }}
          />
        )}

      {activePopup && (
        <Circle
          key={`approx-${activePopup.position.join(",")}`}
          center={activePopup.position}
          radius={APPROX_LOCATION_RADIUS_M}
          pathOptions={{
            color: COLORS.accent,
            weight: 1.5,
            dashArray: '6 6',
            fillColor: COLORS.accent,
            fillOpacity: 0.08,
            className: 'approx-location-circle',
          }}
          renderer={approxCircleRenderer}
          // Catch clicks inside the circle: otherwise they reach the state
          // underneath, which selects it and zooms out to the whole state
          // (and the map would close the popup)
          eventHandlers={{
            preclick: (e) => L.DomEvent.stopPropagation(e),
            click: (e) => L.DomEvent.stopPropagation(e),
          }}
        />
      )}

      {activePopup && (
        <Popup
          key={`${activePopup.type}-${activePopup.position.join(",")}-${activePopup.sighting?.id ?? ""}`}
          position={activePopup.position}
          className="ufo-leaflet-popup"
          maxWidth={380}
          minWidth={260}
          ref={popupRef}
          autoPan={false}
          keepInView={false}
          eventHandlers={{
            remove: () =>
              setPopup((current) =>
                current === activePopup ? null : current
              ),
          }}
        >
          {activePopup.type === "sighting" ? (
            <SightingWindow sighting={activePopup.sighting} />
          ) : (
            <CoincidentSightingsBrowser
              sightings={activePopup.sightings}
              getShape={(s) => getSightingShape(s, nuforcById)}
              onSelect={openSighting}
            />
          )}
        </Popup>
      )}
    </>
  );
}

export default function UfoMap({
  sightings = [],
  year,
  period = "all",
  onPeriodChange,
  onYearChange,
  onSelect,
  selectedState = null,
  onStateSelect,
  onStateClear,
  // Shown as a chip; the sightings are already limited to this shape
  selectedShape = null,
  onShapeClear,
  shapeFilter = "all",
  showSightings = true,
  onShapeCountsChange,
  focusRequest = null,
}) {
  const [nuforcById, setNuforcById] = useState(() => new Map());
  // No layer controls on the map: markers are shown and state colours are off
  const showHeatmap = false;
  const showStates = false;

  // Fetch optional report details from the public folder; do not import it
  useEffect(() => {
    const controller = new AbortController();

    async function loadNuforcData() {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}data/nuforc-results.json`,
          { signal: controller.signal }
        );
        if (!response.ok) return;

        const reports = await response.json();
        if (!Array.isArray(reports)) return;

        const lookup = new Map(
          reports.map((report) => [String(report.id).trim(), report])
        );
        if (!controller.signal.aborted) setNuforcById(lookup);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.warn("Could not load additional NUFORC data:", error);
        }
      }
    }

    loadNuforcData();
    return () => controller.abort();
  }, []);

  const [duplicateOf, setDuplicateOf] = useState(() => new Map());

  // Sightings sharing an exact (lat/lng/date/shape/time) signature with
  // another record -- likely duplicate ingestion between this project's two
  // source feeds, not independently confirmed (see
  // sighting-context-duplicates/build-duplicates.py). Used ONLY to avoid
  // double-counting in the coincident-sightings browser below; every
  // sighting is still fully present on the map and individually viewable.
  useEffect(() => {
    const controller = new AbortController();

    async function loadDuplicates() {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}data/sighting-context/duplicates.json`,
          { signal: controller.signal }
        );
        if (!response.ok) return;
        const data = await response.json();
        if (!controller.signal.aborted) {
          setDuplicateOf(new Map(Object.entries(data?.duplicateOf ?? {})));
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.warn("Could not load duplicate-sighting flags:", error);
        }
      }
    }

    loadDuplicates();
    return () => controller.abort();
  }, []);

  // Count sightings in the selected year, using the SAME shape lookup
  // as the map. Count only sightings with valid coordinates, like Supercluster.
  const shapeCounts = useMemo(() => {
    const counts = { all: 0 };

    for (const sighting of sightings) {
      const lat = Number(sighting.lat);
      const lng = Number(sighting.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const shape = String(getSightingShape(sighting, nuforcById))
        .trim()
        .toLowerCase() || "unknown";

      counts.all += 1;
      counts[shape] = (counts[shape] ?? 0) + 1;
    }

    return counts;
  }, [sightings, nuforcById]);

  // Update the dropdown counts when the year or NUFORC details change.
  useEffect(() => {
    onShapeCountsChange?.(shapeCounts);
  }, [shapeCounts, onShapeCountsChange]);

  // Filter before clustering; hiding the layer does not change counts.
  const visibleSightings = useMemo(() => {
    if (!showSightings) return EMPTY_SIGHTINGS;
    if (shapeFilter === "all") return sightings;

    return sightings.filter((sighting) =>
      String(getSightingShape(sighting, nuforcById))
        .trim()
        .toLowerCase() === shapeFilter
    );
  }, [sightings, nuforcById, shapeFilter, showSightings]);

  return (
    <div className="map-wrapper">
    <MapContainer
      bounds={USA_BOUNDS}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={1.0}
      minZoom={3}
      maxZoom={MAP_MAX_ZOOM}
      preferCanvas={true}
      attributionControl={false}
      zoomControl={false}
      // A quick second click on a state must not zoom in further
      doubleClickZoom={false}
      className="ufo-map"
    >
      {/* Map data credits, without the Leaflet prefix and flag */}
      <AttributionControl prefix={false} />
      <ZoomControl position="bottomright" />
      <MapResizeWatcher />

      <TileLayer
        attribution={
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        }
        url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
      />

      {/* Always mounted: borders and selection work even when the colours are off */}
      <StateLayer
        sightings={sightings}
        year={year}
        showRates={showStates}
        selectedId={selectedState?.id ?? null}
        defaultBounds={USA_BOUNDS}
        onSelect={onStateSelect}
        onDeselect={onStateClear}
      />

      <Header />

      <div className="map-toolbar">
        <LocationSearch
          onLocationSelected={() => onSelect?.(null)}
          selectedState={selectedState}
          stateIdByName={STATE_ID_BY_NAME}
          getStateBounds={stateBounds}
          onStateSelect={onStateSelect}
        />
        {onPeriodChange && onYearChange && (
          <MapYearControl
            period={period}
            year={year}
            minYear={MAP_FIRST_YEAR}
            maxYear={LAST_YEAR}
            onPeriodChange={onPeriodChange}
            onYearChange={onYearChange}
          />
        )}
        <MapFilters
          selectedState={selectedState}
          year={period === "year" ? year : null}
          selectedShape={selectedShape}
          onClearState={onStateClear}
          onClearShape={onShapeClear}
          onClearYear={() => onPeriodChange?.("all")}
        />
      </div>

      {/* The heatmap replaces the markers so the density is readable */}
      {showHeatmap ? (
        <HeatmapLayer sightings={sightings} />
      ) : (
        <ClusteredSightings
          sightings={visibleSightings}
          onSelect={onSelect}
          nuforcById={nuforcById}
          focusRequest={focusRequest}
          duplicateOf={duplicateOf}
        />
      )}
    </MapContainer>

    </div>
  );
}
