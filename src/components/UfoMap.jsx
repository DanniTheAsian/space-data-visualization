import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const USA_BOUNDS = [[24, -125], [49.5, -66.5]];
const MAX_BOUNDS = [[15, -135], [55, -55]];

const SHAPE_COLORS = {
  fireball: "#ff7a1a",
  light: "#fff27a",
  triangle: "#39ff14",
  disk: "#00e5ff",
  circle: "#ff4fd8",
};

export default function UfoMap({ sightings = [], onSelect }) {
  return (
    <MapContainer
      bounds={USA_BOUNDS}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={1.0}
      minZoom={3}
      className="ufo-map"
    >
      <TileLayer
        attribution={'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attribution/">CARTO</a>'}
        url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
      />

      {/* UFO sightings are the only data layer. */}
      {sightings.map((s) => {
        const lat = Number(s.lat);
        const lng = Number(s.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const color = SHAPE_COLORS[s.shape] || "#cccccc";

        return (
          <CircleMarker
            key={s.id}
            center={[lat, lng]}
            radius={5}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity: 0.85,
              weight: 1,
              className: `ufo-dot ufo-${s.shape}`,
            }}
            eventHandlers={{ click: () => onSelect?.(s) }}
          >
            <Tooltip>
              {s.city}, {s.state} · {s.date} · {s.shape}
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
