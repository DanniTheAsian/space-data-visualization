import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "../lib/leafletHeat";

// Viser tætheden af observationer som et simpelt heatmap (leaflet.heat, canvas)
export default function HeatmapLayer({ sightings }) {
  const map = useMap();

  useEffect(() => {
    const points = [];
    for (const s of sightings) {
      const lat = Number(s.lat);
      const lng = Number(s.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      points.push([lat, lng]);
    }

    const layer = L.heatLayer(points, {
      radius: 20,
      blur: 15,
      minOpacity: 0.3,
    }).addTo(map);

    return () => {
      layer.remove();
    };
  }, [sightings, map]);

  return null;
}
