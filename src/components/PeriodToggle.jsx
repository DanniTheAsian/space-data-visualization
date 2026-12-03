import "./PeriodToggle.css";

// Choose between data for all years ("all") and the selected year ("year").
export default function PeriodToggle({ period, year, onChange }) {
  const options = [
    { id: "all", label: "All" },
    { id: "year", label: `Year: ${year}` },
  ];

  return (
    <div className="period-toggle" role="group" aria-label="Period">
      {options.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={period === id}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
