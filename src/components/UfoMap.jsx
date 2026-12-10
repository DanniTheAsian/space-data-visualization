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

// Popups open upward from the marker, so a bigger margin is needed above it
// than to the sides/below. Only pan the map when the point would land outside
// this comfortable zone -- a click well within view should never move it.
const POPUP_VIEW_MARGINS = { left: 160, right: 160, top: 300, bottom: 40 };

function isComfortablyInView(map, lat, lng, margins = POPUP_VIEW_MARGINS) {
  const point = map.latLngToContainerPoint([lat, lng]);
  const size = map.getSize();
  return point.x >= margins.left && point.x <= size.x - margins.right &&
    point.y >= margins.top && point.y <= size.y - margins.bottom;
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
    map.panTo([lat, lng], { animate: true, duration: 0.65 });
    setPopup({ sightingsRef: sightings, type: 'sighting', position: [lat, lng], sighting: selected });
    onSelect?.(selected);
  }, [focusRequest, sightings, map, nuforcById, onSelect]);
  const activePopup = popup?.sightingsRef === sightings ? popup : null;

  function openSighting(s) {
    const enriched = enrichSighting(s, nuforcById);
    onSelect?.(enriched);
    if (!isComfortablyInView(map, enriched.lat, enriched.lng)) {
      map.panTo([enriched.lat, enriched.lng], { animate: true, duration: 0.4 });
    }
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

    if (!isComfortablyInView(map, lat, lng)) {
      map.panTo([lat, lng], { animate: true, duration: 0.4 });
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
          autoPan={false}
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
