import { FROM_COLOR, TO_COLOR } from "../lib/compare";
import { FIRST_YEAR, LAST_YEAR } from "../lib/period";
import "./CompareToggle.css";

const YEARS = [];
for (let y = LAST_YEAR; y >= FIRST_YEAR; y--) YEARS.push(y);

function YearSelect({ label, value, color, onChange }) {
  return (
    <label className="compare-toggle-select">
      <span className="compare-toggle-swatch" style={{ background: color }} aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {YEARS.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );
}

// On/off switch for comparing two years. When on, both years can be picked.
export default function CompareToggle({ enabled, years, onToggle, onYearsChange }) {
  return (
    <div className="compare-toggle">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        className="compare-toggle-switch"
        onClick={() => onToggle(!enabled)}
      >
        <span className="compare-toggle-track" aria-hidden="true">
          <span className="compare-toggle-thumb" />
        </span>
        Compare years
      </button>

      {enabled && (
        <div className="compare-toggle-years" role="group" aria-label="Years to compare">
          <YearSelect
            label="First year"
            value={years.from}
            color={FROM_COLOR}
            onChange={(from) => onYearsChange({ ...years, from })}
          />
          <span>with</span>
          <YearSelect
            label="Second year"
            value={years.to}
            color={TO_COLOR}
            onChange={(to) => onYearsChange({ ...years, to })}
          />
        </div>
      )}
    </div>
  );
}
