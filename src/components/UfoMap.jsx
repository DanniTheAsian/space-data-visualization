
import { useEffect, useMemo, useState } from "react";
import {
  CircleMarker,
  MapContainer,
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

// UFO shape colors
const SHAPE_COLORS = {
  fireball: "#ff7a1a",
  light: "#fff27a",
  triangle: "#39ff14",
  disk: "#00e5ff",
  circle: "#ff4fd8",
};

// Render only the UFO sightings visible on the map
function VisibleSightings({
  sightings,
  onSelect,
  nuforcById,
}) {
  const map = useMap();

  const [bounds, setBounds] = useState(
    () => map.getBounds()
  );

  useMapEvents({
    moveend: (event) => {
      setBounds(event.target.getBounds());
    },
    zoomend: (event) => {
      setBounds(event.target.getBounds());
    },
  });

  const visibleSightings = useMemo(() => {
    return sightings
      .filter((s) => {
        if (s.lat == null || s.lng == null) {
          return false;
        }

        const lat = Number(s.lat);
        const lng = Number(s.lng);

        return (
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          bounds.contains([lat, lng])
        );
      })
      .map((s) => {
        const report = nuforcById.get(
          String(s.id).trim()
        );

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
          explanation:
            report?.explanation ?? s.explanation ?? null,
          reportedAt:
            report?.reportedAt ?? s.reportedAt ?? null,
          mediaIncluded:
            report?.mediaIncluded ?? s.mediaIncluded ?? false,
          href: report?.href ?? s.href ?? null,
        };
      });
  }, [sightings, bounds, nuforcById]);

  return (
    <>
      {visibleSightings.map((s, index) => {
        const shape = String(
          s.shape || "unknown"
        ).toLowerCase();

        const color =
          SHAPE_COLORS[shape] || "#cccccc";

        return (
          <CircleMarker
            key={`${s.id}-${index}`}
            center={[s.lat, s.lng]}
            radius={5}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity: 0.85,
              weight: 1,
              className: `ufo-dot ufo-${shape}`,
            }}
            eventHandlers={{
              click: () => onSelect?.(s),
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
          </CircleMarker>
        );
      })}
    </>
  );
}

export default function UfoMap({
  sightings = [],
  onSelect,
}) {
  const [nuforcById, setNuforcById] = useState(
    () => new Map()
  );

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
          reports.map((report) => [
            String(report.id).trim(),
            report,
          ])
        );

        if (!controller.signal.aborted) {
          setNuforcById(lookup);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.warn(
            "Could not load additional NUFORC data:",
            error
          );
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
      preferCanvas={true}
      className="ufo-map"
    >
      <TileLayer
        attribution={
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        }
        url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
      />

      <VisibleSightings
        sightings={sightings}
        onSelect={onSelect}
        nuforcById={nuforcById}
      />
    </MapContainer>
  );
}
