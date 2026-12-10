import { useEffect, useMemo, useState } from "react";

import { filterByPeriod } from "../lib/period";
import { filterByState } from "../lib/stateCounts";
import {
  aggregateBySettlement,
  groupSettlementTiers,
  MIXED_SETTLEMENT_EXPLANATION,
} from "../lib/settlementStats";
import "./SettlementChart.css";

// The compact {id: tierCode} lookup (scripts/build-settlement-lookup.js),
// fetched once -- not the full per-year classification files, which carry
// far more than this chart needs and would be ~19MB combined across years.
function useSettlementLookup() {
  const [state, setState] = useState({ lookup: null, error: false });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/sighting-context/settlement-by-id.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Settlement lookup missing (${response.status})`);
        return response.json();
      })
      .then((data) => setState({ lookup: data, error: false }))
      .catch((error) => {
        if (error.name !== "AbortError") {
          console.warn("Settlement classification unavailable:", error);
          setState({ lookup: null, error: true });
        }
      });
    return () => controller.abort();
  }, []);

  return state;
}

// Colour per group, fixed (never by rank), from the app's own palette: the
// cyan accent drawn like the highlighted bars elsewhere (see-through fill +
// cyan edge), and the two purples used for bars and selections.
const GROUP_STYLES = {
  urban: { fill: "color-mix(in srgb, var(--color-accent) 55%, transparent)", stroke: "var(--color-accent)" },
  suburban_rural: { fill: "var(--color-primary)", stroke: "none" },
  mixed: { fill: "var(--color-primary-light)", stroke: "none" },
};

// Donut geometry (SVG units = px)
const SIZE = 150;
const OUTER = 72;
const INNER = 48;
const GAP_PX = 2; // surface gap between segments

// SVG path for one ring segment from angle a0 to a1 (radians, 0 = 12 o'clock).
function ringSegment(a0, a1) {
  const c = SIZE / 2;
  const pt = (r, a) => [c + r * Math.sin(a), c - r * Math.cos(a)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = pt(OUTER, a0);
  const [x1, y1] = pt(OUTER, a1);
  const [x2, y2] = pt(INNER, a1);
  const [x3, y3] = pt(INNER, a0);
  return [
    `M${x0},${y0}`,
    `A${OUTER},${OUTER} 0 ${large} 1 ${x1},${y1}`,
    `L${x2},${y2}`,
    `A${INNER},${INNER} 0 ${large} 0 ${x3},${y3}`,
    "Z",
  ].join(" ");
}

// Sightings split into Urban / Suburban & rural / Mixed as a donut, with the
// classified total in the middle; hovering a segment or legend row shows
// that group's count and share there instead.
function SettlementDonut({ groups, total }) {
  const [active, setActive] = useState(null);
  const shown = groups.filter((g) => g.count > 0);
  const pct = (count) => (total > 0 ? (count / total) * 100 : 0);
  const fmtPct = (count) => `${pct(count).toFixed(1)}%`;

  // A single non-empty group is a full ring: draw it as two halves so the
  // arc maths never has to span exactly 360 degrees.
  let angle = 0;
  const segments = [];
  for (const g of shown) {
    const sweep = (g.count / total) * Math.PI * 2;
    const pad = shown.length > 1 ? GAP_PX / OUTER / 2 : 0;
    const a0 = angle + pad;
    const a1 = angle + sweep - pad;
    if (shown.length === 1) {
      segments.push({ key: `${g.key}-a`, group: g, d: ringSegment(0, Math.PI) });
      segments.push({ key: `${g.key}-b`, group: g, d: ringSegment(Math.PI, Math.PI * 2) });
    } else if (a1 > a0) {
      segments.push({ key: g.key, group: g, d: ringSegment(a0, a1) });
    }
    angle += sweep;
  }

  const focus = groups.find((g) => g.key === active);

  return (
    <div className="settlement-donut">
      <svg
        className="settlement-donut-svg"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label={groups.map((g) => `${g.label}: ${g.count.toLocaleString("en-US")} (${fmtPct(g.count)})`).join(", ")}
        onMouseLeave={() => setActive(null)}
      >
        {segments.map((seg) => (
          <path
            key={seg.key}
            d={seg.d}
            fill={GROUP_STYLES[seg.group.key].fill}
            stroke={GROUP_STYLES[seg.group.key].stroke}
            strokeWidth={1}
            className={active && active !== seg.group.key ? "is-dimmed" : undefined}
            onMouseEnter={() => setActive(seg.group.key)}
          />
        ))}
        <text x={SIZE / 2} y={SIZE / 2 - 4} textAnchor="middle" className="settlement-donut-value">
          {focus ? fmtPct(focus.count) : total.toLocaleString("en-US")}
        </text>
        <text x={SIZE / 2} y={SIZE / 2 + 14} textAnchor="middle" className="settlement-donut-caption">
          {focus ? `${focus.count.toLocaleString("en-US")} sightings` : "classified"}
        </text>
      </svg>

      <ul className="settlement-donut-legend">
        {groups.map((g) => (
          <li
            key={g.key}
            className={active && active !== g.key ? "is-dimmed" : undefined}
            onMouseEnter={() => setActive(g.key)}
            onMouseLeave={() => setActive(null)}
          >
            <span
              className="settlement-donut-swatch"
              style={{
                background: GROUP_STYLES[g.key].fill,
                border: GROUP_STYLES[g.key].stroke === "none" ? "none" : `1px solid ${GROUP_STYLES[g.key].stroke}`,
              }}
            />
            <span className="settlement-donut-name">
              {g.label}
              {g.key === "mixed" && (
                <span
                  className="settlement-chart-info"
                  tabIndex={0}
                  role="img"
                  aria-label={MIXED_SETTLEMENT_EXPLANATION}
                  title={MIXED_SETTLEMENT_EXPLANATION}
                >
                  ⓘ
                </span>
              )}
            </span>
            <span className="settlement-donut-count">{g.count.toLocaleString("en-US")}</span>
            <span className="settlement-donut-pct">{fmtPct(g.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// "Sightings by settlement type" -- Urban / Suburban & rural / Mixed,
// responding to the same period (year or All) and state filters as the rest
// of the Geography tab, including a state selected via the map, a direct
// click on a state row, or the location search bar (all three already funnel
// through the same `selectedState` prop this component receives).
//
// No "per 100,000" toggle yet -- that needs a population-by-settlement-type
// aggregate that does not exist yet (see the GHS-POP feasibility
// investigation); this only ever shows total counts.
export default function SettlementChart({ allSightings = [], year = null, selectedState = null }) {
  const { lookup, error } = useSettlementLookup();

  const filtered = useMemo(() => {
    const byPeriod = filterByPeriod(allSightings, year);
    return selectedState ? filterByState(byPeriod, selectedState.id) : byPeriod;
  }, [allSightings, year, selectedState]);

  const aggregate = useMemo(
    () => (lookup ? aggregateBySettlement(filtered, lookup) : null),
    [filtered, lookup]
  );

  const groups = useMemo(() => (aggregate ? groupSettlementTiers(aggregate) : []), [aggregate]);

  if (error) {
    return (
      <div className="settlement-chart">
        <h3>Sightings by settlement type</h3>
        <p className="settlement-chart-note">Settlement classification data is not available.</p>
      </div>
    );
  }

  if (!aggregate) {
    return (
      <div className="settlement-chart">
        <h3>Sightings by settlement type</h3>
        <p className="settlement-chart-note">Loading settlement classification…</p>
      </div>
    );
  }

  const unavailable = aggregate.excludedPre1975 + aggregate.excludedWater + aggregate.noData;
  const coveragePct = aggregate.total > 0 ? (aggregate.classified / aggregate.total) * 100 : 0;

  return (
    <div className="settlement-chart">
      <h3>Sightings by settlement type</h3>

      {aggregate.total === 0 ? (
        <p>No sightings in this selection.</p>
      ) : aggregate.classified === 0 ? (
        <p>None of these sightings have a settlement classification.</p>
      ) : (
        <SettlementDonut groups={groups} total={aggregate.classified} />
      )}

      {aggregate.total > 0 && (
        <p className="settlement-chart-note">
          {aggregate.classified.toLocaleString("en-US")} of{" "}
          {aggregate.total.toLocaleString("en-US")} observations classified ({coveragePct.toFixed(1)}%).
          {aggregate.excludedPre1975 > 0 &&
            ` ${aggregate.excludedPre1975.toLocaleString("en-US")} predate 1975 classification coverage.`}
          {unavailable - aggregate.excludedPre1975 > 0 &&
            ` ${(unavailable - aggregate.excludedPre1975).toLocaleString("en-US")} have no settlement classification available.`}
        </p>
      )}
    </div>
  );
}
