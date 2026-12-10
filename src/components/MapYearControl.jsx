import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "./MapYearControl.css";

// Year picker shown next to the location search on the map.
// "All" shows every year in [minYear, maxYear]; otherwise a single year,
// picked with the slider or the step buttons.
export default function MapYearControl({
  period,
  year,
  minYear,
  maxYear,
  onPeriodChange,
  onYearChange,
}) {
  const wrapperRef = useRef(null);
  const [open, setOpen] = useState(false);
  const isAll = period === "all";
  const sliderYear = Math.min(maxYear, Math.max(minYear, Number(year)));

  useEffect(() => {
    // Keep clicks, drags and scrolling inside the control off the map.
    if (wrapperRef.current) {
      L.DomEvent.disableClickPropagation(wrapperRef.current);
      L.DomEvent.disableScrollPropagation(wrapperRef.current);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDocumentPointerDown(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onDocumentPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onDocumentPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function pickYear(next) {
    onYearChange(Math.min(maxYear, Math.max(minYear, next)));
    onPeriodChange("year");
  }

  return (
    <div className="map-year-control" ref={wrapperRef}>
      <button
        type="button"
        className="map-year-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="map-year-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="map-year-icon">
          <rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span className="map-year-label">{isAll ? "All years" : year}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="map-year-chevron">
          <path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="map-year-panel" id="map-year-panel" role="dialog" aria-label="Choose year">
          <div className="map-year-modes" role="group" aria-label="Period">
            <button
              type="button"
              aria-pressed={isAll}
              onClick={() => onPeriodChange("all")}
            >
              All years
              <span>{minYear}–{maxYear}</span>
            </button>
            <button
              type="button"
              aria-pressed={!isAll}
              onClick={() => pickYear(sliderYear)}
            >
              Single year
              <span>{sliderYear}</span>
            </button>
          </div>

          <div className={isAll ? "map-year-slider is-inactive" : "map-year-slider"}>
            <div className="map-year-slider-head">
              <button
                type="button"
                aria-label="Previous year"
                disabled={!isAll && sliderYear <= minYear}
                onClick={() => pickYear(sliderYear - 1)}
              >‹</button>
              <strong>{sliderYear}</strong>
              <button
                type="button"
                aria-label="Next year"
                disabled={!isAll && sliderYear >= maxYear}
                onClick={() => pickYear(sliderYear + 1)}
              >›</button>
            </div>
            <input
              type="range"
              min={minYear}
              max={maxYear}
              value={sliderYear}
              aria-label="Year"
              onChange={(event) => pickYear(Number(event.target.value))}
            />
            <div className="map-year-slider-ends" aria-hidden="true">
              <span>{minYear}</span>
              <span>{maxYear}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
