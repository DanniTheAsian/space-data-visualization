import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { decideStateSearchAction } from "../lib/resolveState";
import "./LocationSearch.css";

// Search happens entirely in the browser over the compact local index.
// This control does not alter map markers, Supercluster or filters.
const MAX_RESULTS = 8;

function normalized(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function rank(entry, query) {
  const name = normalized(entry.name);
  const state = normalized(entry.stateName ?? entry.state ?? "");
  const abbr = normalized(entry.abbr ?? entry.state ?? "");
  const phrase = `${name} ${state}`;
  const commaPhrase = `${name}, ${abbr}`;
  const term = query.replace(/\s+/g, " ");
  const matches = name.includes(term) || phrase.includes(term) || commaPhrase.includes(term)
    || (entry.type === "state" && abbr === term);
  if (!matches) return null;

  // Exact name > starts with name > name + state > other substring matches.
  // For equal names, favor cities with more reports in the UFO dataset.
  let score = 0;
  if (name === term || abbr === term) score += 1000;
  else if (name.startsWith(term)) score += 600;
  else if (commaPhrase.startsWith(term) || phrase.startsWith(term)) score += 450;
  else score += 150;
  if (entry.type === "state") score += 35;
  score += Math.min(Math.log2(1 + (entry.reports || 0)) * 4, 36);
  return score;
}

export default function LocationSearch({
  onLocationSelected,
  selectedState = null,
  stateIdByName = null,
  getStateBounds = null,
  onStateSelect = null,
}) {
  const map = useMap();
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const [index, setIndex] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [selectionLabel, setSelectionLabel] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/us-locations.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Location index missing (${response.status})`);
        return response.json();
      })
      .then((data) => {
        if (!Array.isArray(data?.places) || !Array.isArray(data?.states)) {
          throw new Error("Invalid location index");
        }
        setIndex([...data.states, ...data.places]);
        setLoadError(false);
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          console.warn("Location search unavailable:", error);
          setLoadError(true);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    // Prevent dragging, double-click zooming and wheel scrolling inside the search control
    // from triggering the underlying Leaflet map.
    if (wrapperRef.current) {
      L.DomEvent.disableClickPropagation(wrapperRef.current);
      L.DomEvent.disableScrollPropagation(wrapperRef.current);
    }
  }, []);

  useEffect(() => {
    function onDocumentPointerDown(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", onDocumentPointerDown);
    return () => document.removeEventListener("pointerdown", onDocumentPointerDown);
  }, []);

  const results = useMemo(() => {
    const term = normalized(query);
    if (!index || term.length < 2) return [];
    const found = [];
    for (const entry of index) {
      const score = rank(entry, term);
      if (score !== null) found.push({ entry, score });
    }
    found.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name)
      || (a.entry.state ?? "").localeCompare(b.entry.state ?? ""));
    return found.slice(0, MAX_RESULTS).map((result) => result.entry);
  }, [index, query]);

  // Keep the keyboard-highlighted result visible: scroll the dropdown when
  // the arrow keys move past its bottom (or top) edge.
  useEffect(() => {
    if (!open || results.length === 0) return;
    const option = document.getElementById(
      `us-location-option-${Math.min(active, results.length - 1)}`
    );
    option?.scrollIntoView({ block: "nearest" });
  }, [active, open, results]);

  function navigateTo(entry) {
    const lat = Number(entry.lat);
    const lng = Number(entry.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    map.closePopup();
    onLocationSelected?.(entry);

    if (entry.type === "state") {
      const decision = stateIdByName
        ? decideStateSearchAction(entry, selectedState, stateIdByName)
        : { action: "fallback", stateId: null };
      let handled = false;

      if (decision.action === "select" && onStateSelect) {
        // Hand off entirely to Danni's state-selection system: StateLayer's
        // own effect flies to the exact GeoJSON bounds and draws the
        // highlighted border, identical to clicking the state directly.
        onStateSelect({ id: decision.stateId, name: entry.name });
        handled = true;
      } else if (decision.action === "renavigate" && getStateBounds) {
        // Already selected -- search is idempotent, not a toggle, so this
        // re-navigates without deselecting. selectedState isn't changing,
        // so StateLayer's own effect won't re-run; fly there directly,
        // matching its own padding/duration for a consistent feel.
        const bounds = getStateBounds(decision.stateId);
        if (bounds) {
          map.flyToBounds(bounds, { padding: [40, 40], duration: 0.8 });
          handled = true;
        }
      }

      if (!handled && Array.isArray(entry.bounds)) {
        // No resolvable/selectable state (e.g. Washington DC, which
        // Danni's StateLayer excludes entirely), or the state-selection
        // props weren't supplied, or bounds couldn't be computed above --
        // fall back to plain Census-bounds navigation, same as before this
        // integration existed.
        map.fitBounds(entry.bounds, {
          padding: [35, 35],
          maxZoom: entry.abbr === "DC" ? 10 : 8,
          animate: true,
          duration: 0.65,
        });
      }
    } else {
      map.flyTo([lat, lng], 10, { animate: true, duration: 0.65 });
    }

    const label = entry.type === "state"
      ? `${entry.name}`
      : `${entry.name}, ${entry.state}`;
    setQuery(label);
    setSelectionLabel(label);
    setOpen(false);
    setActive(0);
    inputRef.current?.blur();
  }

  function onInputKeyDown(event) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((previous) => Math.min(previous + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((previous) => Math.max(0, previous - 1));
    } else if (event.key === "Enter" && open && results.length > 0) {
      event.preventDefault();
      navigateTo(results[Math.min(active, results.length - 1)]);
    }
  }

  return (
    <div className="us-location-search" ref={wrapperRef}>
      <div className="us-location-search-input-wrap">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="us-location-search-icon">
          <circle cx="10.8" cy="10.8" r="6.8" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path d="m16.1 16.1 4.2 4.2" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          aria-label="Search US cities and states"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && results.length > 0}
          aria-controls="us-location-search-results"
          aria-activedescendant={open && results.length > 0 ? `us-location-option-${Math.min(active, results.length - 1)}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search US cities or states"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelectionLabel("");
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => {
            if (query === selectionLabel) inputRef.current?.select();
            setOpen(true);
          }}
          onKeyDown={onInputKeyDown}
        />
        {query && (
          <button type="button" className="us-location-clear" aria-label="Clear location search"
            onClick={() => {
              setQuery("");
              setSelectionLabel("");
              setOpen(false);
              setActive(0);
              inputRef.current?.focus();
            }}
          >×</button>
        )}
      </div>
      {open && normalized(query).length >= 2 && (
        <div className="us-location-dropdown" id="us-location-search-results" role="listbox" aria-label="Locations">
          {loadError ? (
            <div className="us-location-message">Location data missing. Run the location index builder.</div>
          ) : !index ? (
            <div className="us-location-message">Loading locations…</div>
          ) : results.length === 0 ? (
            <div className="us-location-message">No matching US cities or states.</div>
          ) : (
            results.map((entry, idx) => (
              <button
                key={`${entry.type}-${entry.state ?? entry.abbr}-${entry.id ?? entry.name}`}
                id={`us-location-option-${idx}`}
                type="button"
                role="option"
                aria-selected={idx === active}
                className={`us-location-result${idx === active ? " is-active" : ""}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(idx)}
                onClick={() => navigateTo(entry)}
              >
                <span className="us-location-result-icon" aria-hidden="true">{entry.type === "state" ? "▱" : "⌖"}</span>
                <span className="us-location-result-text">
                  <span className="us-location-result-title">{entry.name}{entry.type === "city" ? `, ${entry.state}` : ""}</span>
                  <span className="us-location-result-meta">{entry.type === "state" ? "State" : `City / place · ${entry.stateName || entry.state}`}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
