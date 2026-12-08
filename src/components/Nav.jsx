import "./Nav.css";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "geography", label: "Geography" },
  { id: "events", label: "Events" },
  { id: "demography", label: "Demography" },
];

export default function Nav({ activeTab, onTabChange }) {
  return (
    <nav className="nav">
      <ul className="nav-list">
        {TABS.map(({ id, label }) => (
          <li key={id}>
            <button
              type="button"
              aria-current={activeTab === id ? "true" : undefined}
              onClick={() => onTabChange(id)}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
