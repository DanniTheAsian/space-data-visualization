import { useEffect, useMemo } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { STATES, countByState } from "../lib/stateCounts";
import { per100k, rateColor, stateSummary } from "../lib/statePopulation";

// Own pane above the heatmap (overlayPane 400) but below the markers (markerPane 600),
// so hovering works in both modes and markers stay clickable.
const STATE_PANE = "states";

const BORDER = { color: "#ffffff", weight: 1, opacity: 0.35 };
const HOVER_BORDER = { weight: 2, opacity: 1 };

// States coloured by sightings per 100,000 residents; hover shows the numbers
export default function StateLayer({ sightings, year, onHover }) {
  const map = useMap();
  const counts = useMemo(() => countByState(sightings), [sightings]);

  useEffect(() => {
    if (!map.getPane(STATE_PANE)) {
      map.createPane(STATE_PANE).style.zIndex = 450;
    }

    const layer = L.geoJSON(STATES, {
      pane: STATE_PANE,
      style: (f) => {
        const rate = per100k(counts.get(f.id) ?? 0, f.id, year);
        return {
          ...BORDER,
          pane: STATE_PANE,
          fillColor: rate ? rateColor(rate.rate) : "#000000",
          fillOpacity: rate ? 0.5 : 0,
        };
      },
      onEachFeature: (f, l) => {
        const count = counts.get(f.id) ?? 0;
        const summary = stateSummary(
          f.properties.name,
          count,
          per100k(count, f.id, year),
          year
        );

        l.bindTooltip(
          [
            `<strong>${summary.name}</strong>`,
            summary.sightings,
            summary.rate,
            summary.note && `<em>${summary.note}</em>`,
          ]
            .filter(Boolean)
            .join("<br>"),
          { sticky: true, className: "state-tooltip" }
        );

        l.on({
          mouseover: () => {
            l.setStyle(HOVER_BORDER);
            onHover?.({ id: f.id, name: f.properties.name });
          },
          mouseout: () => {
            l.setStyle(BORDER);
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
