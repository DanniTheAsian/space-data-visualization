import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import Supercluster from "supercluster";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import SightingPopup from "./SightingPopup";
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

// Map zoom limits
const MAP_MAX_ZOOM = 16;

// Clustering settings
// Above CLUSTER_MAX_ZOOM every sighting is shown as its own dot.
const CLUSTER_MAX_ZOOM = 13;
const CLUSTER_RADIUS = 50; // pixels

// UFO shape colors
const SHAPE_COLORS = {
  fireball: "#ff7a1a",
  light: "#fff27a",
  triangle: "#39ff14",
  disk: "#00e5ff",
  circle: "#ff4fd8",
};

function shapeColor(shape) {
  return SHAPE_COLORS[String(shape || "unknown").toLowerCase()] || "#cccccc";
}

// Cache one Supercluster index per sightings array (e.g. per year),
// so going back to a year you have already seen is instant.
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
      // GeoJSON uses [lng, lat]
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

// Merge the NUFORC report details into a sighting.
// Only done for the sighting the user clicks, not for every point.
function enrichSighting(s, nuforcById) {
  const report = nuforcById.get(String(s.id).trim());

  return {
    ...s,
    ...report,

    // Keep original coordinates and date
    id: s.id,
    lat: Number(s.lat),
    lng: Number(s.lng),
    date: s.date,
    year: s.year,

    // UFO report details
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

// Current map view as a Supercluster bbox + integer zoom.
// The bounds are padded a little so dots just outside the screen
// are already drawn while panning.
function getView(map) {
  const b = map.getBounds().pad(0.2);
  return {
    bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
    zoom: Math.round(map.getZoom()),
  };
}

// Cluster icons are cached per size and count.
const iconCache = new Map();

function clusterIcon(count) {
  const size = count < 10 ? 28 : count < 100 ? 36 : count < 1000 ? 46 : 56;
  const key = `${size}-${count}`;
  let icon = iconCache.get(key);

  if (!icon) {
    const label = count >= 1000 ? `${(count / 1000).toFixed(1)}k` : count;
    icon = L.divIcon({
      html: `<div><span>${label}</span></div>`,
      className: "ufo-cluster",
      iconSize: [size, size],
    });
    iconCache.set(key, icon);
  }
  return icon;
}

// Render clusters and single sightings for the visible part of the map
function ClusteredSightings({ sightings, onSelect, nuforcById }) {
  const map = useMap();
  const [view, setView] = useState(() => getView(map));

  // moveend also fires after a zoom
  useMapEvents({
    moveend: () => setView(getView(map)),
  });

  const index = useMemo(() => getIndex(sightings), [sightings]);

  const features = useMemo(
    () => index.getClusters(view.bbox, view.zoom),
    [index, view]
  );

  // The one open popup. It belongs to a specific index, so it
  // disappears automatically when the year (and index) changes.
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

    // Many sightings at (almost) the same coordinates – they will
    // never split up, so show them as a list instead.
    setPopup({
      index,
      type: "list",
      position: [lat, lng],
      sightings: index
        .getLeaves(clusterId, Infinity)
        .map((f) => f.properties)
        .sort((a, b) => String(b.date).localeCompare(String(a.date))),
    });
  }

  return (
    <>
      {features.map((f) => {
        const [lng, lat] = f.geometry.coordinates;
        const props = f.properties;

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

        const color = shapeColor(props.shape);
        const shape = String(props.shape || "unknown").toLowerCase();

        return (
          <CircleMarker
            key={props.id}
            center={[lat, lng]}
            radius={5}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity: 0.85,
              weight: 1,
              className: `ufo-dot ufo-${shape}`,
            }}
            eventHandlers={{
              click: () => openSighting(props),
            }}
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
                {activePopup.sightings.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => openSighting(s)}>
                      <span
                        className="ufo-cluster-list-dot"
                        style={{ background: shapeColor(s.shape) }}
                      />
                      {s.date} · {s.shape || "unknown"}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Popup>
      )}
    </>
  );
}

export default function UfoMap({ sightings = [], onSelect }) {
  const [nuforcById, setNuforcById] = useState(() => new Map());

  // Load optional NUFORC details from the public folder
  useEffect(() => {
    const controller = new AbortController();

    async function loadNuforcData() {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}data/nuforc-results.json`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          return;
        }

        const reports = await response.json();

        if (!Array.isArray(reports)) {
          return;
        }

        const lookup = new Map(
          reports.map((report) => [String(report.id).trim(), report])
        );

        if (!controller.signal.aborted) {
          setNuforcById(lookup);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.warn("Could not load additional NUFORC data:", error);
        }
      }
    }

    loadNuforcData();

    return () => controller.abort();
  }, []);

  return (
    <MapContainer
      bounds={USA_BOUNDS}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={1.0}
      minZoom={3}
      maxZoom={MAP_MAX_ZOOM}
      preferCanvas={true}
      className="ufo-map"
    >
      <TileLayer
        attribution={
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        }
        url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
      />

      <ClusteredSightings
        sightings={sightings}
        onSelect={onSelect}
        nuforcById={nuforcById}
      />
    </MapContainer>
  );
}
