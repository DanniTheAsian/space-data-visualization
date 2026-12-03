import { COLORS, SHAPE_COLORS } from "../theme";
import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import Supercluster from "supercluster";
import {
  AttributionControl,
  Marker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import SightingPopup from "./SightingPopup";
import HeatmapLayer from "./HeatmapLayer";
import MapControls from "./MapControls";
import StateLayer from "./StateLayer";
import { countByState } from "../lib/stateCounts";
import { per100k, stateSummary } from "../lib/statePopulation";
import "./SightingPopup.css";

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

// Supercluster settings
const CLUSTER_MAX_ZOOM = 13;
const CLUSTER_RADIUS = 50;

// Colors shared by map icons and popup lists
const DEFAULT_ICON_COLOR = COLORS.shapeDefault;
const ICON_SIZE = 22;
const EMPTY_SIGHTINGS = [];

// Load the SVGs from src/assets (e.g. 16-fireball.svg -> fireball)
const svgFiles = import.meta.glob("../assets/[0-9][0-9]-*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

const shapeSvgs = Object.fromEntries(
  Object.entries(svgFiles).map(([path, svg]) => [
    path.split("/").pop().replace(/^\d+-/, "").replace(/\.svg$/, ""),
    svg,
  ])
);

// Separate caches for individual UFO icons and cluster icons
const shapeIconCache = new Map();
const clusterIconCache = new Map();

function shapeColor(shape) {
  const key = String(shape || "unknown").trim().toLowerCase();
  return SHAPE_COLORS[key] || DEFAULT_ICON_COLOR;
}

function getShapeIcon(shape) {
  const normalized = String(shape || "unknown").trim().toLowerCase();
  const key = shapeSvgs[normalized] ? normalized : "unknown";

  if (shapeIconCache.has(key)) return shapeIconCache.get(key);

  // The shapes branch includes 24-unknown.svg as a fallback.
  const sourceSvg = shapeSvgs[key] || shapeSvgs.unknown;
  if (!sourceSvg) {
    throw new Error("Missing UFO shape icon: src/assets/24-unknown.svg");
  }

  const svg = sourceSvg.replaceAll("#1e293b", shapeColor(key));
  const icon = L.icon({
    iconUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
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

// Cache one Supercluster index per sightings array (e.g. per year)
const indexCache = new WeakMap();

function getIndex(sightings) {
  let index = indexCache.get(sightings);
  if (index) return index;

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

  index = new Supercluster({
    radius: CLUSTER_RADIUS,
    maxZoom: CLUSTER_MAX_ZOOM,
    minPoints: 2,
  });
  index.load(points);
  indexCache.set(sightings, index);
  return index;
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

function ClusteredSightings({ sightings, onSelect, nuforcById }) {
  const map = useMap();
  const [view, setView] = useState(() => getView(map));

  useMapEvents({
    moveend: () => setView(getView(map)),
  });

  const index = useMemo(() => getIndex(sightings), [sightings]);
  const features = useMemo(
    () => index.getClusters(view.bbox, view.zoom),
    [index, view]
  );

  // Keep only the popup belonging to the current sightings index
  const [popup, setPopup] = useState(null);
  const activePopup = popup?.index === index ? popup : null;

  function openSighting(s) {
    const enriched = enrichSighting(s, nuforcById);
    onSelect?.(enriched);
    setPopup({
      index,
      type: "sighting",
      position: [enriched.lat, enriched.lng],
      sighting: enriched,
    });
  }

  function handleClusterClick(clusterId, lat, lng) {
    const expansionZoom = index.getClusterExpansionZoom(clusterId);

    if (expansionZoom <= CLUSTER_MAX_ZOOM) {
      map.flyTo([lat, lng], Math.min(expansionZoom, MAP_MAX_ZOOM), {
        duration: 0.5,
      });
      return;
    }

    // Coincident sightings cannot split further: show a list instead
    setPopup({
      index,
      type: "list",
      position: [lat, lng],
      sightings: index
        .getLeaves(clusterId, Infinity)
        .map((feature) => feature.properties)
        .sort((a, b) => String(b.date).localeCompare(String(a.date))),
    });
  }

  return (
    <>
      {features.map((feature) => {
        const [lng, lat] = feature.geometry.coordinates;
        const props = feature.properties;

        if (props.cluster) {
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
        }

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

      {activePopup && (
        <Popup
          key={`${activePopup.type}-${activePopup.position.join(",")}-${activePopup.sighting?.id ?? ""}`}
          position={activePopup.position}
          className="ufo-leaflet-popup"
          maxWidth={300}
          minWidth={200}
          autoPan={true}
          keepInView={true}
          autoPanPadding={[50, 50]}
          eventHandlers={{
            remove: () =>
              setPopup((current) =>
                current === activePopup ? null : current
              ),
          }}
        >
          {activePopup.type === "sighting" ? (
            <SightingPopup sighting={activePopup.sighting} />
          ) : (
            <div className="sighting-popup ufo-cluster-list">
              <span className="popup-label">
                {activePopup.sightings.length} SIGHTINGS AT THIS LOCATION
              </span>
              <ul>
                {activePopup.sightings.map((s) => {
                  const shape = getSightingShape(s, nuforcById);
                  return (
                    <li key={s.id}>
                      <button type="button" onClick={() => openSighting(s)}>
                        <span
                          className="ufo-cluster-list-dot"
                          style={{ background: shapeColor(shape) }}
                        />
                        {s.date} · {shape}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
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
  shapeFilter = "all",
  showSightings = true,
  onShapeCountsChange,
}) {
  const [nuforcById, setNuforcById] = useState(() => new Map());
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showStates, setShowStates] = useState(false);
  // State under the mouse: { id, name } or null
  const [hoveredState, setHoveredState] = useState(null);

  // Numbers for the hovered state in the selected year (also updates during Play)
  let hovered = null;
  if (hoveredState) {
    const count = countByState(sightings).get(hoveredState.id) ?? 0;
    hovered = stateSummary(
      hoveredState.name,
      count,
      per100k(count, hoveredState.id, year),
      year
    );
  }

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
        onHover={setHoveredState}
        showRates={showStates}
        selectedId={selectedState?.id ?? null}
        defaultBounds={USA_BOUNDS}
        onSelect={onStateSelect}
      />

      {/* The heatmap replaces the markers so the density is readable */}
      {showHeatmap ? (
        <HeatmapLayer sightings={sightings} />
      ) : (
        <ClusteredSightings
          sightings={sightings}
          onSelect={onSelect}
          nuforcById={nuforcById}
        />
      )}
    </MapContainer>

    {/* Outside MapContainer so clicks on the controls do not reach the map */}
    <MapControls
      showHeatmap={showHeatmap}
      onToggleHeatmap={() => setShowHeatmap((on) => !on)}
      showStates={showStates}
      onToggleStates={() => {
        setShowStates((on) => !on);
        setHoveredState(null);
      }}
      hovered={hovered}
    />
    </div>
  );
}
