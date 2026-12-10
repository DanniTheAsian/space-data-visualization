import { useMemo } from 'react';
import { getHoliday, getLocalEvent, screenLaunches } from '../data/sightingContextCatalog';
import './SightingContext.css';

// The sky/ twilight label already exists (it drives screenLaunches' radius
// tiering) -- reused here as a plain, non-expandable informational row, not
// a claim of confirmed visibility.
const LIGHT_LABEL_SIMPLE = {
  'Daylight': 'Daylight',
  'Civil twilight': 'Twilight',
  'Nautical twilight': 'Twilight',
  'Astronomical twilight': 'Twilight',
  'Nighttime': 'Night',
};

const LIGHT_ICON = {
  Daylight: '☀',
  Twilight: '◐',
  Night: '☾',
};

// Per-fact-type icon + title. Titles deliberately retain the project's
// existing uncertainty framing (e.g. "Potential ISS Flyover") -- only the
// title is composed here; each fact's own `description` text (already
// written, scientifically worded) is never rewritten. `starlink` is handled
// by its own dedicated row (see StarlinkRow below), not this generic map.
const FACT_ICON = {
  fireball: '☄',
  iss: '⊚',
  planet: '✦',
  star: '✶',
  meteor_shower: '✧',
  conjunction: '✺',
};

function factTitle(fact) {
  switch (fact.type) {
    case 'fireball': return 'Possible Fireball Match';
    case 'iss': return 'Potential ISS Flyover';
    case 'planet': return fact.name ? `${fact.name} Visible` : 'Planet Visible';
    case 'star': return 'Sirius Visible';
    case 'meteor_shower': return fact.name ? `${fact.name} Meteor Shower` : 'Meteor Shower';
    case 'conjunction': return 'Planetary Conjunction';
    default: return 'Astronomical Event';
  }
}

// A compact, expandable fact row: icon + short title + chevron when
// collapsed; the full (pre-written, verbatim) explanatory text only when
// expanded. A native <details>/<summary> disclosure -- already fully
// supports click-to-expand/collapse with no custom state, and is reset for
// free whenever the parent sighting changes (see UfoMap.jsx's Popup `key`,
// which includes the sighting id -- this whole subtree remounts on switch,
// so no row can carry over open from a previous sighting).
//
// `subtitle` is optional and used only by rows that have a short, always-
// visible numeric summary worth showing before expansion (currently just
// the Starlink row) -- plain fact rows omit it, showing only their title.
function ContextItem({ icon, title, subtitle, status = 'missing', children }) {
  return (
    <details className={`sc3-item sc3-${status}`}>
      <summary className="sc3-summary">
        <span className="sc3-icon" aria-hidden="true">{icon}</span>
        <span className="sc3-main">
          <span className="sc3-title">{title}</span>
          {subtitle && <span className="sc3-subtitle">{subtitle}</span>}
        </span>
        <span className="sc3-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div className="sc3-details">{children}</div>
    </details>
  );
}

// Compact numeric stat used inside the Starlink row's expanded body.
function StatBlock({ value, label }) {
  return (
    <div className="sc3-stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

// Dedicated Starlink activity row. Uses the already-calculated numeric
// fields from sighting-context-starlink/build-starlink-overhead.py directly
// (countSunlitAbove15, nBrighterThan5) -- never parsed out of description
// text. Only rendered when there is something genuinely worth surfacing:
// at least one satellite meeting the existing potential-visibility
// threshold (nBrighterThan5 > 0), or the existing exceptional-tier fact.
// A zero-potentially-visible result -- even though genuinely evaluated,
// not a data gap -- is a negative result and is hidden entirely per this
// display rule; the underlying record is still fetched/available for any
// future analytical view, only this row's visibility changes. The
// exceptional-tier fact (when present) is folded into this same row rather
// than rendered as a second, redundant entry -- its own description and the
// server's selection/priority logic are both unchanged, only where it's
// displayed differs.
function StarlinkRow({ starlinkRecord, starlinkActivity, exceptionalFact, methodology }) {
  const isExceptional = Boolean(exceptionalFact);
  const potentiallyVisible = starlinkRecord?.nBrighterThan5 ?? 0;
  if (starlinkRecord?.status !== 'evaluated' || (potentiallyVisible <= 0 && !isExceptional)) return null;

  const sunlit = starlinkRecord.countSunlitAbove15 ?? 0;
  const barPct = sunlit > 0 ? Math.round((Math.min(potentiallyVisible, sunlit) / sunlit) * 100) : 0;

  return (
    <ContextItem icon="✛" title="Starlink Satellites"
      subtitle={`${sunlit} sunlit · ${potentiallyVisible} potentially visible`}
      status={isExceptional ? 'available' : 'limited'}>
      <div className="sc3-stat-row">
        <StatBlock value={sunlit} label="Sunlit satellites above 15° elevation" />
        <StatBlock value={potentiallyVisible} label="Potentially visible under suitable dark-sky conditions" />
      </div>
      {sunlit > 0 && (
        <div className="sc3-bar-track" aria-hidden="true">
          <div className="sc3-bar-fill" style={{ width: `${barPct}%` }} />
        </div>
      )}
      {isExceptional && (
        <p className="sc3-highlight">{exceptionalFact.description}</p>
      )}
      {starlinkActivity && <p>{starlinkActivity}</p>}
      <details className="sc3-subdetails">
        <summary>Source &amp; methodology</summary>
        <p className="sc3-fine">{methodology}</p>
      </details>
    </ContextItem>
  );
}

// A plain informational row with no expansion -- used only for the
// light-condition line, which has nothing to disclose beyond its own label.
function InfoRow({ icon, title }) {
  return (
    <div className="sc3-item sc3-inforow">
      <div className="sc3-summary sc3-summary-static">
        <span className="sc3-icon" aria-hidden="true">{icon}</span>
        <span className="sc3-main">
          <span className="sc3-title">{title}</span>
        </span>
      </div>
    </div>
  );
}

function Source({ href, children }) {
  return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
}

// Labels describe how closely something matched the screening criteria, not
// confidence that it explains the sighting -- "Confident: Distance" read as
// confidence in an explanation, which this panel explicitly disclaims.
function ConfidencePill({ label, confidence, confidentText = 'Close match', limitedText = 'Loose match' }) {
  if (!confidence) return null;
  return (
    <span className={`sc3-pill sc3-pill-${confidence}`}>
      {label}: {confidence === 'confident' ? confidentText : limitedText}
    </span>
  );
}

// Pure presentational component: all data is already resolved by the caller
// (SightingWindow.jsx owns every fetch). This renders zero or more
// non-collapsible category groups, each containing compact, expandable fact
// rows -- or nothing at all (including no "Sighting Context" heading) when
// there is truly nothing to show.
export default function SightingContext({ sighting, skyRecord, astroFile, starlinkFile, launches }) {
  const id = String(sighting?.id ?? '');
  const reportedUtc = skyRecord?.utc ?? null;
  const sunLabel = skyRecord?.label ?? skyRecord?.twilightLabel ?? null;
  const astroRecord = astroFile?.byId?.[id] ?? null;
  const starlinkRecord = starlinkFile?.byId?.[id] ?? null;

  const holiday = useMemo(() => getHoliday(sighting), [sighting]);
  const localEvent = useMemo(() => getLocalEvent(sighting), [sighting]);
  const events = useMemo(() => screenLaunches(sighting, reportedUtc, launches, sunLabel), [sighting, reportedUtc, launches, sunLabel]);

  if (!sighting) return null;

  const event = events[0] ?? null;
  const hasLaunch = Boolean(event);
  const hasHoliday = Boolean(holiday);
  const hasLocalEvent = Boolean(localEvent);

  // astroRecord is present (even with an empty facts array) whenever the
  // offline script actually attempted this sighting -- that's what lets
  // "checked, nothing noteworthy" read differently from "time never
  // resolved, never attempted" (null astroRecord) below.
  const lightTag = reportedUtc ? LIGHT_LABEL_SIMPLE[sunLabel] ?? null : null;
  const allFacts = astroRecord?.facts ?? [];
  // iss/starlink facts move to the Human-made Activity category below --
  // everything else (fireball/planet/star/meteor_shower/conjunction) stays
  // in Astronomical Context.
  const astronomicalFacts = allFacts.filter((f) => f.type !== 'iss' && f.type !== 'starlink');
  const issFact = allFacts.find((f) => f.type === 'iss') ?? null;
  const starlinkExceptionalFact = allFacts.find((f) => f.type === 'starlink') ?? null;
  const starlinkActivity = astroRecord?.starlinkActivity ?? null;

  const showAstronomicalGroup = Boolean(lightTag) || astronomicalFacts.length > 0;
  // Mirrors StarlinkRow's own visibility rule exactly, so this category's
  // "anything to show" check and the row's own render guard never disagree.
  const showStarlinkRow = starlinkRecord?.status === 'evaluated'
    && ((starlinkRecord?.nBrighterThan5 ?? 0) > 0 || Boolean(starlinkExceptionalFact));
  const showHumanMadeGroup = showStarlinkRow || Boolean(issFact) || hasLaunch;

  const hasAnyContext = showAstronomicalGroup || showHumanMadeGroup || hasHoliday || hasLocalEvent;
  if (!hasAnyContext) return null;

  return (
    <div className="modal-section sc3-context-section">
      <h3>Sighting Context</h3>
      <section className="sc3-panel" aria-label="Sighting context">

        {showAstronomicalGroup && (
          <div className="sc3-group">
            <h4 className="sc3-group-title">Astronomical Context</h4>

            {lightTag && <InfoRow icon={LIGHT_ICON[lightTag]} title={lightTag} />}

            {astronomicalFacts.map((fact, i) => (
              <ContextItem key={i} icon={FACT_ICON[fact.type] ?? '✦'} title={factTitle(fact)} status="limited">
                <p>{fact.description}</p>
              </ContextItem>
            ))}

            <p className="sc3-fine sc3-group-caveat">Potential sky visibility, not confirmed explanations.</p>
            <details className="sc3-subdetails">
              <summary>Source &amp; methodology</summary>
              <p className="sc3-fine">{astroFile?.methodology}</p>
              <p className="sc3-fine">Source: {astroFile?.source}</p>
            </details>
          </div>
        )}

        {showHumanMadeGroup && (
          <div className="sc3-group">
            <h4 className="sc3-group-title">Human-made Activity</h4>

            {showStarlinkRow && (
              <StarlinkRow starlinkRecord={starlinkRecord} starlinkActivity={starlinkActivity}
                exceptionalFact={starlinkExceptionalFact} methodology={starlinkFile?.methodology} />
            )}

            {issFact && (
              <ContextItem icon={FACT_ICON.iss} title={factTitle(issFact)} status="limited">
                <p>{issFact.description}</p>
              </ContextItem>
            )}

            {hasLaunch && (
              <ContextItem icon="↗" title={event.title}
                status={event.screenedOverlap ? "available" : "limited"}>
                <p><strong>{event.title}</strong> launched from {event.location} at {event.launchedUtc.slice(11, 16)} UTC
                  {Number.isFinite(event.distanceKm) ? `, approx. ${event.distanceKm.toLocaleString('en-US')} km from the report's coordinates` : ''}.</p>
                <p className="sc3-pills">
                  <ConfidencePill label="Distance" confidence={event.distanceConfidence} />
                  <ConfidencePill label="Timing" confidence={event.timeConfidence} />
                </p>
                <p>{event.screenedOverlap
                  ? 'The reported time and distance from the launch pad overlap a broad screening window. This does not establish that the rocket or its exhaust was visible.'
                  : 'This is a dated, nearby launch only; its visibility or relationship to this sighting has not been established.'}</p>
                <p><Source href={event.sourceUrl}>Source: {event.source}</Source></p>
                <p className="sc3-fine">Reentry tracking is not yet available — this currently covers catalogued rocket launches only.</p>
              </ContextItem>
            )}
          </div>
        )}

        {(hasHoliday || hasLocalEvent) && (
          <div className="sc3-group">
            <h4 className="sc3-group-title">Holidays and Local Events</h4>
            {hasHoliday && (
              <ContextItem icon="▦" title={holiday.title}
                status={holiday.tier === 'confident' ? 'available' : 'limited'}>
                <p>{holiday.detail}</p>
                <p className="sc3-pills">
                  <ConfidencePill label="Likelihood" confidence={holiday.tier}
                    confidentText="High activity" limitedText="Lower activity" />
                </p>
              </ContextItem>
            )}
            {hasLocalEvent && (
              <ContextItem icon="▤" title={localEvent.title}
                status={localEvent.tier === 'confident' ? 'available' : 'limited'}>
                <p><strong>{localEvent.title}</strong>
                  {Number.isFinite(localEvent.distanceKm) ? `, approx. ${localEvent.distanceKm.toLocaleString('en-US')} km from the report's coordinates` : ''}.</p>
                <p>{localEvent.detail}</p>
                <p className="sc3-pills">
                  <ConfidencePill label="Likelihood" confidence={localEvent.tier}
                    confidentText="High activity" limitedText="Lower activity" />
                </p>
                <p className="sc3-fine">Dates are an approximate typical window, not this year's exact schedule.</p>
              </ContextItem>
            )}
          </div>
        )}

        <p className="sc3-footer">Context is not an identification. “Not analyzed” and “not in our catalog” do not mean nothing happened.</p>
      </section>
    </div>
  );
}
