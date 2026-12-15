import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import ufoLogo from "../assets/ufo-logo.svg";
import "./Header.css";

// Title card over the bottom-left of the map. The description folds away,
// leaving only the logo and title.
export default function Header() {
  const ref = useRef(null);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    // Keep clicks and scrolling on the card off the map underneath.
    if (ref.current) {
      L.DomEvent.disableClickPropagation(ref.current);
      L.DomEvent.disableScrollPropagation(ref.current);
    }
  }, []);

  return (
    <header className={open ? "header map-header is-open" : "header map-header"} ref={ref}>
      <div className="header-toggle" onClick={() => setOpen((value) => !value)}>
        <img src={ufoLogo} alt="UFO logo" />
        <h1>UAP Explorer</h1>
        <button
          type="button"
          className="header-chevron-button"
          aria-expanded={open}
          aria-controls="header-description"
          aria-label={open ? "Hide description" : "Show description"}
          onClick={(event) => {
            // The whole row toggles; don't toggle twice.
            event.stopPropagation();
            setOpen((value) => !value);
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="header-chevron">
            <path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className="header-description" id="header-description" hidden={!open}>
        <p>
          Thousands of people across the United States report seeing something
          unexplained in the sky every year. This dashboard covers UFO sightings
          from 1990 to 2024, seen through four lenses: an overview of the
          reports, their geography, the events around them and the demography
          of the places they come from.
        </p>
      </div>
    </header>
  );
}
