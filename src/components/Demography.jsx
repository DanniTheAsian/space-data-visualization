import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  bachelorTrend,
  educationBreakdown,
  populationSummary,
  useDemographyData,
} from "../lib/demography";
import { LAST_YEAR, filterByPeriod } from "../lib/period";
import { STATES, countByState } from "../lib/stateCounts";
import { populationFor } from "../lib/statePopulation";
import { COLORS } from "../theme";
import "./Demography.css";

const TOOLTIP_STYLE = {
  contentStyle: {
    backgroundColor: COLORS.card,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 8,
  },
  labelStyle: { color: COLORS.text, fontWeight: 600 },
  itemStyle: { color: COLORS.text },
};

const AXIS_TICK = { fontSize: 11, fill: COLORS.textMuted };

function formatPct(value) {
  return value == null ? "–" : `${value.toFixed(1)}%`;
}

function formatRate(value) {
  return value == null ? "–" : value.toFixed(2);
}

// Sightings per 100,000 residents for every state: Map { FIPS id -> { count, rate } }
function ratesByState(allSightings, year) {
  const counts = countByState(filterByPeriod(allSightings, year));
  const rates = new Map();

  for (const { id } of STATES.features) {
    const pop = populationFor(id, year);
    if (!pop) continue;
    const count = counts.get(id) ?? 0;
    rates.set(id, { count, population: pop.population, rate: (count / pop.population) * 1e5 });
  }

  return rates;
}

// One point per state with both education and sightings data, always in map order
function scatterPoints(populationRows, rates, year) {
  const points = [];
  for (const feature of STATES.features) {
    const rate = rates.get(feature.id);
    const stats = populationSummary(populationRows, feature.properties.name, year);
    if (!rate || !stats) continue;
    points.push({
      id: feature.id,
      name: feature.properties.name,
      bachelorPct: stats.bachelorPct,
      rate: rate.rate,
    });
  }
  return points;
}

// Axis ranges covering every year, so the axes stay put when the year changes
function scatterDomains(populationRows, allSightings, years) {
  let minX = Infinity, maxX = -Infinity, maxY = 0;
  for (const year of years) {
    for (const p of scatterPoints(populationRows, ratesByState(allSightings, year), year)) {
      minX = Math.min(minX, p.bachelorPct);
      maxX = Math.max(maxX, p.bachelorPct);
      maxY = Math.max(maxY, p.rate);
    }
  }
  if (!Number.isFinite(minX)) return null;
  return {
    x: [Math.floor(minX / 5) * 5, Math.ceil(maxX / 5) * 5],
    y: [0, Math.ceil(maxY)],
  };
}

// Sightings per 100k for one state, or for all states together (Puerto Rico left out)
function areaRate(rates, stateId) {
  if (stateId) return rates.get(stateId)?.rate ?? null;

  let count = 0;
  let population = 0;
  for (const [id, entry] of rates) {
    if (id === "72") continue;
    count += entry.count;
    population += entry.population;
  }
  return population > 0 ? (count / population) * 1e5 : null;
}

// Everything shown for one year. Education fields are null/empty without data.
function yearView(data, allSightings, stateName, stateId, year) {
  const rates = ratesByState(allSightings, year);
  const hasData = data.years.includes(year);
  return {
    year,
    hasData,
    sightingRate: areaRate(rates, stateId),
    summary: hasData ? populationSummary(data.population, stateName, year) : null,
    education: hasData
      ? educationBreakdown(data.education, data.population, stateName, year)
      : [],
    points: hasData ? scatterPoints(data.population, rates, year) : [],
  };
}

// Dot for one state; the selected state is larger and orange
function StateDot({ cx, cy, payload, selectedId }) {
  const isSelected = payload.id === selectedId;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={isSelected ? 7 : 4}
      fill={isSelected ? COLORS.highlight : COLORS.accent}
      fillOpacity={isSelected ? 1 : 0.7}
      stroke={isSelected ? COLORS.text : "none"}
      strokeWidth={1.5}
    />
  );
}

function StatCard({ label, value }) {
  return (
    <div className="demography-stat">
      <span className="demography-stat-label">{label}</span>
      <strong className="demography-stat-value">{value}</strong>
    </div>
  );
}

function EducationBars({ rows }) {
  const maxPct = Math.max(...rows.map((row) => row.pct ?? 0));

  return (
    <div className="demography-bars" role="list" aria-label="Education level">
      {rows.map(({ level, pct }) => (
        <div className="demography-bar-row" role="listitem" key={level}>
          <span className="demography-bar-name">{level}</span>
          <div aria-hidden="true">
            <div
              className={pct === maxPct ? "demography-bar is-highest" : "demography-bar"}
              style={{ width: `${maxPct > 0 ? ((pct ?? 0) / maxPct) * 100 : 0}%` }}
            />
          </div>
          <span className="demography-bar-value">{formatPct(pct)}</span>
        </div>
      ))}
    </div>
  );
}

// Keeps the chart's place in the layout, with a message instead of the chart
function NoData({ text, chart = false }) {
  return (
    <div className={chart ? "demography-no-data is-chart" : "demography-no-data"}>
      {text}
    </div>
  );
}

function ScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;

  return (
    <div className="demography-tooltip" style={TOOLTIP_STYLE.contentStyle}>
      <strong>{point.name}</strong>
      <div>Bachelor+: {formatPct(point.bachelorPct)}</div>
      <div>Sightings per 100k: {formatRate(point.rate)}</div>
    </div>
  );
}

export default function Demography({ allSightings = [], selectedState = null, year = null }) {
  const { data, error } = useDemographyData();
  const stateName = selectedState?.name ?? null;
  const stateId = selectedState?.id ?? null;

  // "All" shows the latest year
  const shownYear = year ?? LAST_YEAR;

  const view = useMemo(
    () => (data ? yearView(data, allSightings, stateName, stateId, shownYear) : null),
    [data, allSightings, stateName, stateId, shownYear]
  );

  const trend = useMemo(() => {
    if (!data) return null;
    // Every year up to LAST_YEAR, so missing years (2020) show as a gap in the line
    const trendYears = [];
    for (let y = data.years[0]; y <= LAST_YEAR; y++) trendYears.push(y);
    return {
      rows: bachelorTrend(data.population, trendYears, stateName),
      missingYears: trendYears.filter((y) => !data.years.includes(y)),
    };
  }, [data, stateName]);

  const domains = useMemo(
    () =>
      data
        ? scatterDomains(
            data.population,
            allSightings,
            data.years.filter((y) => y <= LAST_YEAR)
          )
        : null,
    [data, allSightings]
  );

  if (error) return <p>Could not load demographic data: {error}</p>;
  if (!view) return <p>Loading demographic data…</p>;

  const { summary, education, points, sightingRate, hasData } = view;
  const areaName = stateName ?? "United States";
  const noDataText = `No data for ${shownYear}`;

  return (
    <div className="demography">
      <h2>Demography / {areaName}</h2>
      <p className="demography-intro">
        Education among residents aged 25 and over, compared with UFO sightings
        in {shownYear}.
      </p>
      {!hasData && (
        <p className="demography-note">
          Education data is only available for {data.years[0]}–{LAST_YEAR}, except{" "}
          {trend.missingYears.join(", ")}.
        </p>
      )}

      <div className="demography-stats">
        <StatCard
          label={`Population 25+ (${shownYear})`}
          value={summary ? summary.population25.toLocaleString("en-US") : "No data"}
        />
        <StatCard
          label="High school or higher"
          value={summary ? formatPct(summary.highSchoolPct) : "No data"}
        />
        <StatCard
          label="Bachelor's or higher"
          value={summary ? formatPct(summary.bachelorPct) : "No data"}
        />
        <StatCard
          label={`Sightings per 100k (${shownYear})`}
          value={formatRate(sightingRate)}
        />
      </div>

      <section>
        <h2>Education Level</h2>
        <p className="demography-intro">
          Highest level of education completed, as a share of residents aged 25+.
        </p>
        {education.length > 0 ? (
          <EducationBars rows={education} />
        ) : (
          <NoData text={noDataText} />
        )}
      </section>

      <section>
        <h2>Education vs. Sightings</h2>
        <p className="demography-intro">
          Each dot is a state: share with a bachelor&apos;s degree or higher against
          sightings per 100,000 residents.
        </p>
        {points.length === 0 ? (
          <NoData text={noDataText} chart />
        ) : (
          <div className="demography-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 12, bottom: 16, left: 0 }}>
                <CartesianGrid stroke={COLORS.border} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="bachelorPct"
                  name="Bachelor+"
                  unit="%"
                  domain={domains?.x ?? ["auto", "auto"]}
                  allowDataOverflow
                  tickFormatter={(v) => Math.round(v)}
                  tick={AXIS_TICK}
                  label={{
                    value: "Bachelor's or higher (%)",
                    position: "insideBottom",
                    offset: -10,
                    fill: COLORS.textMuted,
                    fontSize: 11,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="rate"
                  name="Per 100k"
                  domain={domains?.y ?? [0, "auto"]}
                  allowDataOverflow
                  width={44}
                  tick={AXIS_TICK}
                />
                <Tooltip content={<ScatterTooltip />} cursor={{ strokeDasharray: "3 3" }} />
                {/* Fixed order and no animation, so dots only move when the data does */}
                <Scatter
                  data={points}
                  isAnimationActive={false}
                  shape={<StateDot selectedId={stateId} />}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section>
        <h2>Bachelor&apos;s Degree Over Time</h2>
        <p className="demography-intro">
          Share of residents aged 25+ with a bachelor&apos;s degree or higher.
        </p>
        <div className="demography-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend.rows} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={COLORS.border} strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={AXIS_TICK} />
              <YAxis
                width={44}
                unit="%"
                domain={["auto", "auto"]}
                tickFormatter={(v) => Math.round(v)}
                tick={AXIS_TICK}
              />
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(value) => (value == null ? "No data" : formatPct(value))}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {hasData && (
                <ReferenceLine x={shownYear} stroke={COLORS.primaryLight} strokeDasharray="4 4" />
              )}
              {/* Years without data are left as a gap in the lines */}
              {trend.missingYears.map((y) => (
                <ReferenceLine
                  key={y}
                  x={y}
                  stroke="none"
                  label={{ value: "No data", position: "insideTop", fill: COLORS.textMuted, fontSize: 10 }}
                />
              ))}
              <Line
                type="monotone"
                dataKey="us"
                name="United States"
                stroke={COLORS.textMuted}
                strokeDasharray="5 5"
                dot={false}
              />
              {stateName && (
                <Line
                  type="monotone"
                  dataKey="state"
                  name={stateName}
                  stroke={COLORS.highlight}
                  dot={{ r: 2 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
