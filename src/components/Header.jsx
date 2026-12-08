import ufoLogo from "../assets/ufo-logo.svg";
import "./Header.css";
export default function Header({ year, setYear }) {
  return (
    <header className="header">
      <div className="header-brand">
        <div className="header-brand1">
        <img src={ufoLogo} alt="UFO logo" />
        <h1>UFO Explorer</h1>
      </div>
      <input
        type="number"
        min={1950}
        max={2026}
        value={year}
        onChange={(e) => setYear(Number(e.target.value))}
        aria-label="Filter by year"
        />
        </div>
    <p style={{fontSize: 12}}>
      Thousands of people across the United States report seeing something
      unexplained in the sky every year. This dashboard looks at more than three
      decades of UFO sightings: where and when they happen, what people say
      they saw, and how the reports relate to events in the sky, popular
      culture and the people who live there.
    </p>

    </header>
  );
}