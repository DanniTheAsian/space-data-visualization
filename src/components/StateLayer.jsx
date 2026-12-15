import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { COLORS } from "../theme";
import { STATES, US_STATES, countByState } from "../lib/stateCounts";
import { per100k, rateColor, stateSummary } from "../lib/statePopulation";

// Own pane above the heatmap (overlayPane 400) but below the markers (markerPane 600),
// so hovering works in both modes and markers stay clickable.
const STATE_PANE = "states";

const BORDER = { color: "#ffffff", weight: 1, opacity: 0.35 };
// Grey on hover, darker than the near-white selected outline
const HOVER_BORDER = { color: COLORS.borderHover, weight: 2, opacity: 1 };
// Almost white purple, so the selected state stands out against the map
const SELECTED_BORDER = { color: COLORS.primaryPale, weight: 3, opacity: 1 };

// Bounds of a state. Alaska's islands cross the 180° meridian, so points with a
// positive longitude are skipped; otherwise its bounds would span the whole world.
export function stateBounds(id) {
  const state = STATES.features.find((f) => f.id === id);
  if (!state) return null;

  const points = state.geometry.coordinates
    .flat(state.geometry.type === "Polygon" ? 1 : 2)
    .filter(([lng]) => lng < 0)
    .map(([lng, lat]) => [lat, lng]);

  return points.length ? L.latLngBounds(points) : null;
}

// Clickable states with borders. With showRates they are also coloured by sightings per
// 100,000 residents and hover shows the numbers.
export default function StateLayer({
  sightings,
  year,
  onHover,
  showRates = true,
  selectedId = null,
  defaultBounds,
  onSelect,
  onDeselect,
}) {
  const map = useMap();
  const counts = useMemo(() => countByState(sightings), [sightings]);

  useEffect(() => {
    if (!map.getPane(STATE_PANE)) {
      map.createPane(STATE_PANE).style.zIndex = 450;
    }

    function border(id) {
      return id === selectedId ? SELECTED_BORDER : BORDER;
    }

    // Only the 50 states can be hovered and selected (no DC or Puerto Rico)
    const layer = L.geoJSON(US_STATES, {
      pane: STATE_PANE,
      style: (f) => {
        const rate = per100k(counts.get(f.id) ?? 0, f.id, year);
        return {
          ...border(f.id),
          pane: STATE_PANE,
          fillColor: rate ? rateColor(rate.rate) : "#000000",
          fill: true,
          fillOpacity: showRates && rate ? 0.5 : 0,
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

        if (showRates) l.bindTooltip(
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
            if (f.id !== selectedId) l.setStyle(HOVER_BORDER);
            onHover?.({ id: f.id, name: f.properties.name });
          },
          mouseout: () => {
            l.setStyle(border(f.id));
            onHover?.(null);
          },
          click: (e) => {
            // Keep the click from reaching the map, where it would clear the selection.
            L.DomEvent.stopPropagation(e);
            // Already in this state: keep the selection and the current view.
            if (f.id === selectedId) return;
            // Second half of a double-click: the map is already moving underneath it.
            if (e.originalEvent?.detail > 1) return;
            onSelect?.({ id: f.id, name: f.properties.name });
          },
        });
      },
    }).addTo(map);

    // Clicking outside the states (e.g. the water) clears the selection.
    function handleMapClick(e) {
      // A click on a popup button that removes the popup content (e.g. picking
      // a sighting in a cluster list) still reaches the map, but from an
      // element no longer on the page. That is not a click on the map.
      if (e.originalEvent?.target?.isConnected === false) return;
      // Second half of a double-click on a state: the map has started moving, so
      // it can land on the water. It should not undo the selection.
      if (e.originalEvent?.detail > 1) return;
      onDeselect?.();
    }
    if (selectedId) map.on("click", handleMapClick);

    return () => {
      layer.remove();
      map.off("click", handleMapClick);
    };
  }, [map, counts, year, onHover, showRates, selectedId, onSelect, onDeselect]);

  // Zoom to the selected state, and back out when the selection is cleared.
  const zoomedId = useRef(null);
  useEffect(() => {
    if (zoomedId.current === selectedId) return;
    zoomedId.current = selectedId;

    const bounds = selectedId ? stateBounds(selectedId) : defaultBounds;
    if (bounds) map.flyToBounds(bounds, { padding: [40, 40], duration: 0.8 });
  }, [map, selectedId, defaultBounds]);

  return null;
}
