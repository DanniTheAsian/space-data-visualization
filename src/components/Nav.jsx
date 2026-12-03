import "./Nav.css";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "geography", label: "Geography" },
  { id: "reports", label: "Reports" },
  { id: "reports-2", label: "Reports" },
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
