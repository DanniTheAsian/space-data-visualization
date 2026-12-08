import "./PeriodToggle.css";

// Choose between data for all years ("all") and the selected year ("year").
// Disabled while two years are being compared.
export default function PeriodToggle({ period, year, onChange, disabled = false }) {
  const options = [
    { id: "all", label: "All" },
    { id: "year", label: `Year: ${year}` },
  ];

  return (
    <div
      className={disabled ? "period-toggle is-disabled" : "period-toggle"}
      role="group"
      aria-label="Period"
    >
      {options.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={!disabled && period === id}
          disabled={disabled}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
