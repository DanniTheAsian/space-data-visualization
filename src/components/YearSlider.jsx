export default function YearSlider({ year, onChange }) {
  return (
    <div className="year-slider">
      <label htmlFor="year">
        År: <strong>{year}</strong>
      </label>
      <input
        id="year"
        type="range"
        min={1950}
        max={2014}
        value={year}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}