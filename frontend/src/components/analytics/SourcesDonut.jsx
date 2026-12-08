import React, { useMemo } from 'react';

const SIZE = 200;
const STROKE = 28;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

// Matches the three real sources this app scrapes from (Google search, the
// Shopify Catalogue path, and free-text Custom Query — see
// backend/src/services/searchService.js) using the same color language as
// the rest of the Progress Report.
const SEGMENTS = [
  { key: 'google', label: 'Google', colorVar: '--teal', className: 'pr-donut-google' },
  { key: 'catalogue', label: 'Shopify Catalog', colorVar: '--sky', className: 'pr-donut-catalogue' },
  { key: 'customQuery', label: 'Custom Query', colorVar: '--pink', className: 'pr-donut-custom-query' },
];

// Light -> brand-color stop pairs for each segment's gradient (same light
// tints already used by the horizontal bar fills below — see
// .pr-fill-teal/.pr-fill-sky in progressReport.css — so the whole page
// stays on one consistent "glossy" palette). Gives each ring segment a
// subtle 3D sheen instead of a flat, single-tone stroke.
const GRADIENT_STOPS = {
  '--teal': ['#c9b8ff', 'var(--teal)'],
  '--sky': ['#bfe0ff', 'var(--sky)'],
  '--pink': ['#ffd3e6', 'var(--pink)'],
};

// Donut/ring chart — replaces the old horizontal-bar "Google vs Catalogue"
// card with a ring chart + legend, matching the target design's
// "Leads by Source" card.
export default function SourcesDonut({ sources, loading }) {
  const google = sources?.google || 0;
  const catalogue = sources?.catalogue || 0;
  const customQuery = sources?.customQuery || 0;
  const total = google + catalogue + customQuery;

  const VALUES = { google, catalogue, customQuery };

  const arcs = useMemo(() => {
    if (total === 0) return [];
    let offset = 0;
    return SEGMENTS.map((seg) => {
      const value = VALUES[seg.key];
      const pct = value / total;
      const len = pct * CIRC;
      const arc = { ...seg, value, pct: Math.round(pct * 100), dashArray: `${len} ${CIRC - len}`, dashOffset: -offset };
      offset += len;
      return arc;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google, catalogue, customQuery, total]);

  return (
    <div className="pr-card pr-donut-card">
      <div className="pr-card-head">
        <h3>Leads by Source</h3>
      </div>

      {loading ? (
        <div className="pr-skel pr-skel-donut" />
      ) : total === 0 ? (
        <div className="pr-empty">No lead activity for this period.</div>
      ) : (
        <div className="pr-donut-body">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="pr-donut-svg">
            <defs>
              {arcs.map((arc) => {
                const [light, dark] = GRADIENT_STOPS[arc.colorVar] || ['#fff', `var(${arc.colorVar})`];
                return (
                  <linearGradient key={arc.key} id={`src-donut-grad-${arc.key}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={light} />
                    <stop offset="100%" stopColor={dark} />
                  </linearGradient>
                );
              })}
              <radialGradient id="src-donut-center-grad" cx="35%" cy="30%" r="75%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#f1eeff" />
              </radialGradient>
            </defs>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className="pr-donut-track" strokeWidth={STROKE} fill="none" />
            {arcs.map((arc) => (
              <circle
                key={arc.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                strokeWidth={STROKE}
                strokeLinecap="round"
                className={arc.className}
                style={{ stroke: `url(#src-donut-grad-${arc.key})` }}
                strokeDasharray={arc.dashArray}
                strokeDashoffset={arc.dashOffset}
                transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              />
            ))}
            {/* Glossy highlight sweep — simulates a light source from the
                upper-left for a raised, glass-like ring. */}
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke="rgba(255,255,255,0.5)"
              strokeWidth={STROKE * 0.3}
              strokeLinecap="round"
              strokeDasharray={`${CIRC * 0.2} ${CIRC}`}
              strokeDashoffset={CIRC * 0.08}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              className="pr-donut-gloss"
            />
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R - STROKE / 2 - 8} fill="url(#src-donut-center-grad)" className="pr-donut-center-disc" />
            <text x={SIZE / 2} y={SIZE / 2 - 6} textAnchor="middle" className="pr-donut-center-value">
              {total.toLocaleString()}
            </text>
            <text x={SIZE / 2} y={SIZE / 2 + 16} textAnchor="middle" className="pr-donut-center-label">
              Total Leads
            </text>
          </svg>

          <ul className="pr-donut-legend">
            {arcs.map((arc) => (
              <li key={arc.key}>
                <span className="pr-donut-swatch" style={{ background: `var(${arc.colorVar})` }} />
                <span className="pr-donut-legend-label">{arc.label}</span>
                <span className="pr-donut-legend-pct">{arc.pct}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}