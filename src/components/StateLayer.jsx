import { useEffect, useMemo } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { STATES, countByState } from "../lib/stateCounts";

// Egen pane over heatmappet (overlayPane 400) men under markørerne (markerPane 600),
// så hover virker i begge tilstande, og markører stadig kan klikkes.
const STATE_PANE = "states";

const BASE_STYLE = {
  pane: STATE_PANE,
  color: "#ffffff",
  weight: 1,
  opacity: 0.25,
  fillColor: "#ffffff",
  fillOpacity: 0,
};

const HOVER_STYLE = { weight: 2, opacity: 0.9, fillOpacity: 0.08 };

const fmt = (n) => n.toLocaleString("da-DK");

// Statsgrænser; hover viser antal observationer i staten for det valgte år
export default function StateLayer({ sightings, year, onHover }) {
  const map = useMap();
  const counts = useMemo(() => countByState(sightings), [sightings]);

  useEffect(() => {
    if (!map.getPane(STATE_PANE)) {
      map.createPane(STATE_PANE).style.zIndex = 450;
    }

    const layer = L.geoJSON(STATES, {
      style: () => BASE_STYLE,
      onEachFeature: (f, l) => {
        const count = counts.get(f.id) ?? 0;
        const name = f.properties.name;

        l.bindTooltip(
          `<strong>${name}</strong><br>${fmt(count)} ${
            count === 1 ? "observation" : "observationer"
          } i ${year}`,
          { sticky: true, className: "state-tooltip" }
        );

        l.on({
          mouseover: () => {
            l.setStyle(HOVER_STYLE);
            onHover?.({ id: f.id, name });
          },
          mouseout: () => {
            l.setStyle(BASE_STYLE);
            onHover?.(null);
          },
        });
      },
    }).addTo(map);

    return () => {
      layer.remove();
    };
  }, [map, counts, year, onHover]);

  return null;
}
