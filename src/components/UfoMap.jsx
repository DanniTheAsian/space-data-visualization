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
  useMap,
  useMapEvents,
} from "react-leaflet";
import { createClusterWorkerClient } from "./clusterWorkerClient";
import { shapeIconUrl, shapeSvgs } from "../lib/shapeIcons";
import { US_STATES } from "../lib/stateCounts";
import { buildStateIdByName } from "../lib/resolveState";
import HeatmapLayer from "./HeatmapLayer";
import LocationSearch from "./LocationSearch";
import SightingWindow from "./SightingWindow";
import CoincidentSightingsBrowser from "./CoincidentSightingsBrowser";
import "./SightingPopup.css";
import StateLayer, { stateBounds } from "./StateLayer";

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

// Every sighting in this dataset is only ever "city" location precision, not
// a street address -- a plain approximate-area circle is honest about that,
// unlike a real municipal boundary (which would answer a different question:
// legal city limits, not geocoding uncertainty). One flat radius since we
// have no per-location precision data to vary it meaningfully.
const APPROX_LOCATION_RADIUS_M = 5000;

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

// Distance from the point to the popup's edge when it opens beside/below it:
// half the marker icon plus room for the tip.
const POPUP_SIDE_GAP = ICON_SIZE / 2 + 12;
const PLACEMENTS = ["top", "right", "left", "bottom"];

// Popup offset (relative to the point) for each placement. Leaflet anchors a
// popup by its bottom-centre, so `y` is where its bottom edge lands and `x`
// shifts its centre. The `--side`/`--bottom` classes drop Leaflet's 20px
// tip margin, so the sizes below are the popup box itself.
function placementOffset(placement, w, h) {
  switch (placement) {
    case "right": return L.point(w / 2 + POPUP_SIDE_GAP, h / 2);
    case "left": return L.point(-(w / 2 + POPUP_SIDE_GAP), h / 2);
    case "bottom": return L.point(0, h + POPUP_SIDE_GAP);
    default: return L.point(0, 7 - ICON_SIZE / 2);
  }
}

// Controls that sit on top of the map and must never cover the popup.
const MAP_OVERLAY_SELECTORS = [
  ".us-location-search-input-wrap",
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
function placementRect(placement, point, w, h) {
  const topGap = 20 - (7 - ICON_SIZE / 2); // tip margin minus top offset
  if (placement === "top") return { left: point.x - w / 2, top: point.y - topGap - h, w, h };
  if (placement === "bottom") return { left: point.x - w / 2, top: point.y + POPUP_SIDE_GAP, w, h };
  if (placement === "right") return { left: point.x + POPUP_SIDE_GAP, top: point.y - h / 2, w, h };
  return { left: point.x - POPUP_SIDE_GAP - w, top: point.y - h / 2, w, h };
}

// How much of the popup would be cut off (in px) by the map edges, padding
// included, or hidden under a control, if it opened on this side of the point.
function placementOverflow(placement, point, size, w, h, obstacles) {
  const pad = POPUP_PAN_PADDING;
  const box = placementRect(placement, point, w, h);
  const over = (a, b) => Math.max(0, b - a);
  let overflow = over(box.left, pad.x) + over(size.x - pad.x, box.left + w) +
    over(box.top, pad.y) + over(size.y - pad.y, box.top + h);
  for (const o of obstacles) overflow += obstacleOverlap(box, o);
  return overflow;
}

function choosePlacement(map, latlng, w, h, current, obstacles) {
  const point = map.latLngToContainerPoint(latlng);
  const size = map.getSize();
  // Keep the current side while it still fits, so a popup doesn't jump around
  // when its content grows.
  if (current && placementOverflow(current, point, size, w, h, obstacles) === 0) return current;
  let best = PLACEMENTS[0], bestOverflow = Infinity;
  for (const placement of PLACEMENTS) {
    const overflow = placementOverflow(placement, point, size, w, h, obstacles);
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
    // The controls sit top-left, so slide the popup below or to the right of
    // the control, whichever is the smaller move that still fits the map.
    const down = moved.top - o.bottom; // negative: popup moves down
    const right = moved.left - o.right; // negative: popup moves right
    const downFits = moved.top + moved.h - down + pad.y <= size.y;
    const rightFits = moved.left + moved.w - right + pad.x <= size.x;
    const useDown = downFits && (!rightFits || -down <= -right);
    if (useDown || !rightFits) dy += down;
    else dx += right;
  }
  return L.point(dx, dy);
}

// Opens the popup on the side of the point with the most room (above, beside
// or below), then pans the map only if it still doesn't fit. Re-runs when the
// content resizes (e.g. sighting context loading after open), so the whole
// popup stays on screen.
function useSmartPopupPlacement(popupRef, map, deps) {
  useEffect(() => {
    const popup = popupRef.current;
    const container = popup?.getElement?.();
    const node = container?.querySelector(".leaflet-popup-content");
    if (!popup || !node) return;
    let placement = null;

    const place = () => {
      if (!popup.isOpen()) return;
      const w = container.offsetWidth;
      const h = container.offsetHeight;
      const obstacles = getMapObstacles(map);
      placement = choosePlacement(map, popup.getLatLng(), w, h, placement, obstacles);
      for (const p of PLACEMENTS) {
        container.classList.toggle(`ufo-popup--${p}`, p === placement);
      }
      popup.options.offset = placementOffset(placement, w, h);
      // Leaflet's own autoPan stays off: it only knows the map edges, not the
      // controls on top of the map, so the pan is worked out here instead.
      popup.update();

      const point = map.latLngToContainerPoint(popup.getLatLng());
      const box = placementRect(placement, point, w, h);
      const pan = popupPanOffset(box, map.getSize(), obstacles);
      if (pan.x || pan.y) map.panBy(pan, { animate: true });
    };

    place();
    if (typeof ResizeObserver === "undefined") return;
    let raf = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place);
    });
    observer.observe(node);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function clusterIcon(count) {
  const size = count < 10 ? 28 : count < 100 ? 36 : count < 1000 ? 46 : 56;
  const key = `${size}-${count}`;
  let icon = clusterIconCache.get(key);

  if (!icon) {
    const label = count >= 1000 ? `${(count / 1000).toFixed(1)}k` : count;
    icon = L.divIcon({
      html: `<div><span>${label}</span></div>`,
      className: "ufo-cluster",
      iconSize: [size, size],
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
      ?.load(points, { radius: CLUSTER_RADIUS, maxZoom: CLUSTER_MAX_ZOOM, minPoints: 2 })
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
  const pointFeatures = useMemo(() => features.filter((f) => !f.properties.cluster), [features]);
  const cappedPointFeatures = useMemo(
    () => pointFeatures.slice(0, MAX_INDIVIDUAL_MARKERS),
    [pointFeatures]
  );
  const overflowCount = Math.max(0, pointFeatures.length - MAX_INDIVIDUAL_MARKERS);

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
  usePopupMaxHeight(map);
  useSmartPopupPlacement(popupRef, map, [activePopup]);

  function openSighting(s) {
    const enriched = enrichSighting(s, nuforcById);
    onSelect?.(enriched);
    setPopup({
      sightingsRef: sightings,
      type: "sighting",
      position: [enriched.lat, enriched.lng],
      sighting: enriched,
    });
  }

  async function handleClusterClick(clusterId, lat, lng) {
    const expansionZoom = await workerRef.current.getClusterExpansionZoom(clusterId);

    if (expansionZoom <= CLUSTER_MAX_ZOOM) {
      map.flyTo([lat, lng], Math.min(expansionZoom, MAP_MAX_ZOOM), {
        duration: 0.5,
      });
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
      {clusterFeatures.map((feature) => {
        const [lng, lat] = feature.geometry.coordinates;
        const props = feature.properties;
        return (
          <Marker
            key={`c-${props.cluster_id}`}
            position={[lat, lng]}
            icon={clusterIcon(props.point_count)}
            eventHandlers={{
              click: () => handleClusterClick(props.cluster_id, lat, lng),
            }}
          />
        );
      })}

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
          />
        )}

      {activePopup && (
        <Circle
          key={`approx-${activePopup.position.join(",")}`}
          center={activePopup.position}
          radius={APPROX_LOCATION_RADIUS_M}
          pathOptions={{
            color: '#00e5ff',
            weight: 1.5,
            dashArray: '6 6',
            fillColor: '#00e5ff',
            fillOpacity: 0.08,
          }}
          interactive={false}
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
  onSelect,
  selectedState = null,
  onStateSelect,
  onStateClear,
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
      className="ufo-map"
    >
      {/* Map data credits, without the Leaflet prefix and flag */}
      <AttributionControl prefix={false} />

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

      <LocationSearch
        onLocationSelected={() => onSelect?.(null)}
        selectedState={selectedState}
        stateIdByName={STATE_ID_BY_NAME}
        getStateBounds={stateBounds}
        onStateSelect={onStateSelect}
      />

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
