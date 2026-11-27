
import { useMemo, useState } from "react";
import L from "leaflet";
import {
  Marker,
  MapContainer,
  Popup,
  TileLayer,
  useMapEvents,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import SightingPopup from "./SightingPopup";
import "./SightingPopup.css";

import nuforcData from "../../public/data/nuforc-results.json";

const USA_BOUNDS = [[24, -125], [49.5, -66.5]];
const MAX_BOUNDS = [[10, -180], [75, -50]];

const SHAPE_COLORS = {
  fireball: "#ff7a1a",
  light: "#fff27a",
  triangle: "#39ff14",
  disk: "#00e5ff",
  circle: "#ff4fd8",
};

const DEFAULT_ICON_COLOR = "#e2e8f0";
const ICON_SIZE = 22;

// Load all shape icons (e.g. "../assets/16-fireball.svg" -> "fireball")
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

// One reusable Leaflet icon per shape
const iconCache = new Map();

function getShapeIcon(shape) {
  const key = shapeSvgs[shape] ? shape : "unknown";
  if (iconCache.has(key)) return iconCache.get(key);

  const color = SHAPE_COLORS[key] || DEFAULT_ICON_COLOR;
  // Icons are drawn in dark slate; recolor so they show on the dark map
  const svg = shapeSvgs[key].replaceAll("#1e293b", color);

  const icon = L.icon({
    iconUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    iconSize: [ICON_SIZE, ICON_SIZE],
    iconAnchor: [ICON_SIZE / 2, ICON_SIZE / 2],
    popupAnchor: [0, -ICON_SIZE / 2],
    className: `ufo-icon ufo-${key}`,
  });

  iconCache.set(key, icon);
  return icon;
}

// Create lookup once
const nuforcById = new Map(
  nuforcData.map((report) => [
    String(report.id).trim(),
    report,
  ])
);

// Render only sightings inside the visible map
function VisibleSightings({ sightings, onSelect }) {
  const map = useMapEvents({
    moveend: () => {
      setBounds(map.getBounds());
    },
  });

  const [bounds, setBounds] = useState(() => map.getBounds());

  // Filter visible sightings and combine with NUFORC
  const visibleSightings = useMemo(() => {
    return sightings
      .filter((s) => {
        const lat = Number(s.lat);
        const lng = Number(s.lng);

        return (
          s.lat != null &&
          s.lng != null &&
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          bounds.contains([lat, lng])
        );
      })
      .map((s) => {
        const report = nuforcById.get(String(s.id).trim());

        return {
          ...s,
          ...report,

          // Keep UAP coordinates and dates
          id: s.id,
          lat: Number(s.lat),
          lng: Number(s.lng),
          date: s.date,
          year: s.year,

          // Additional NUFORC data
          shape: report?.shape || s.shape,
          city: report?.city ?? null,
          state: report?.state ?? null,
          country: report?.country ?? null,
          summary: report?.summary ?? null,
          explanation: report?.explanation ?? null,
          reportedAt: report?.reportedAt ?? null,
          mediaIncluded: report?.mediaIncluded ?? false,
          href: report?.href ?? null,
        };
      });
  }, [sightings, bounds]);

  return visibleSightings.map((s) => {
    const shape = s.shape?.toLowerCase();

    return (
      <Marker
        key={s.id}
        position={[s.lat, s.lng]}
        icon={getShapeIcon(shape)}
        eventHandlers={{
          click: () => {
            console.log("UAP ID:", s.id);
            console.log("NUFORC Summary:", s.summary);

            onSelect?.(s);
          },
        }}
      >
        <Popup
          className="ufo-leaflet-popup"
          maxWidth={300}
          minWidth={200}
          autoPan={true}
          keepInView={true}
          autoPanPadding={[50, 50]}
        >
          <SightingPopup sighting={s} />
        </Popup>
      </Marker>
    );
  });
}

export default function UfoMap({ sightings = [], onSelect }) {
  return (
    <MapContainer
      bounds={USA_BOUNDS}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={1.0}
      minZoom={3}
      preferCanvas={true}
      className="ufo-map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attribution/">CARTO</a>'
        url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
      />

      <VisibleSightings
        sightings={sightings}
        onSelect={onSelect}
      />
    </MapContainer>
  );
}
