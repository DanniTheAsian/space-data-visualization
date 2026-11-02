import { MapContainer, TileLayer, CircleMarker } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Det område kortet starter med at vise (fastlands-USA)
const USA_BOUNDS = [[24, -125], [49.5, -66.5]];
// Hvor langt man må trække kortet væk
const MAX_BOUNDS = [[15, -135], [55, -55]];

// Farve per UFO-form
const SHAPE_COLORS = {
  fireball: "#ff7a1a",
  light: "#fff27a",
  triangle: "#39ff14",
  disk: "#00e5ff",
  circle: "#ff4fd8",
};

export default function UfoMap({ sightings, onSelect }) {
  return (
    <MapContainer
      bounds={USA_BOUNDS}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={1.0}
      minZoom={3}
      className="ufo-map"
    >
    <TileLayer
        attribution='&copy; <a 
    href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 
    contributors &copy; <a href="https://carto.com/attribution/">CARTO</a>'
        url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}
    {r}.png?key=${import.meta.env.VITE_CARTO_KEY}`}
    />

      {sightings.map((s) => {
        const color = SHAPE_COLORS[s.shape] || "#cccccc";
        return (
          <CircleMarker
            key={s.id}
            center={[s.lat, s.lng]}
            radius={5}
            pathOptions={{
              color: color,
              fillColor: color,
              fillOpacity: 0.85,
              weight: 1,
              className: `ufo-dot ufo-${s.shape}`,
            }}
            eventHandlers={{ click: () => onSelect(s) }}
          />
        );
      })}
    </MapContainer>
  );
}