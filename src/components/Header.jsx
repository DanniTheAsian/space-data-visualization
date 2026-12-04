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
    <p style={{fontSize: 12}}>Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>

    </header>
  );
}