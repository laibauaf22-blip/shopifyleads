import React, { useMemo } from 'react';

const SIZE = 200;
const STROKE = 28;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const MAX_SEGMENTS = 5; // top 5 countries get their own slice; the rest roll into "Other"

// Cycles through the app's existing brand colors (same variables
// components/analytics/SourcesDonut.jsx uses) — enough distinct hues for
// the top 5 slices, plus a neutral grey for "Other".
const PALETTE = ['--teal', '--sky', '--coral', '--violet', '--pink'];
const OTHER_COLOR = '--muted';

// Light -> brand-color stop pairs, one per PALETTE entry (plus the neutral
// "Other" grey) — same glossy-gradient treatment as SourcesDonut.jsx, kept
// as its own copy here since the two components' palettes only partially
// overlap (coral/violet appear here but not there).
const GRADIENT_STOPS = {
  '--teal': ['#c9b8ff', 'var(--teal)'],
  '--sky': ['#bfe0ff', 'var(--sky)'],
  '--coral': ['#ffd6bb', 'var(--coral)'],
  '--violet': ['#ded4ff', 'var(--violet)'],
  '--pink': ['#ffd3e6', 'var(--pink)'],
  '--muted': ['#e3e0ee', 'var(--muted)'],
};

/**
 * Donut/ring chart for "leads by country" — same ring-with-legend visual
 * as components/analytics/SourcesDonut.jsx, generalized from a fixed
 * 2-segment (Google/Catalog) chart to however many countries actually
 * appear in /api/admin/leads-by-country's `rows` ({ country, count }).
 * Only the top MAX_SEGMENTS countries get their own slice; anything
 * beyond that is grouped into a single "Other" slice so the ring/legend
 * stay readable even on a deployment with leads from dozens of countries.
 */
export default function CountryDonutChart({ rows, loading }) {
  const { arcs, total } = useMemo(() => {
    const all = (rows || []).filter((r) => (r.count || 0) > 0);
    const sum = all.reduce((s, r) => s + r.count, 0);
    if (sum === 0) return { arcs: [], total: 0 };

    const top = all.slice(0, MAX_SEGMENTS);
    const rest = all.slice(MAX_SEGMENTS);
    const otherCount = rest.reduce((s, r) => s + r.count, 0);

    const segments = top.map((r, i) => ({
      key: r.country || `segment-${i}`,
      label: r.country || 'Unknown',
      value: r.count,
      colorVar: PALETTE[i % PALETTE.length],
    }));
    if (otherCount > 0) {
      segments.push({ key: '__other__', label: 'Other', value: otherCount, colorVar: OTHER_COLOR });
    }

    let offset = 0;
    const built = segments.map((seg) => {
      const pct = seg.value / sum;
      const len = pct * CIRC;
      const arc = { ...seg, pct: Math.round(pct * 100), dashArray: `${len} ${CIRC - len}`, dashOffset: -offset };
      offset += len;
      return arc;
    });

    return { arcs: built, total: sum };
  }, [rows]);

  return (
    <div className="pr-card pr-donut-card">
      <div className="pr-card-head">
        <h3>Leads by Country</h3>
      </div>

      {loading ? (
        <div className="pr-skel pr-skel-donut" />
      ) : total === 0 ? (
        <div className="pr-empty">No leads for this period.</div>
      ) : (
        <div className="pr-donut-body">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="pr-donut-svg">
            <defs>
              {arcs.map((arc, i) => {
                const [light, dark] = GRADIENT_STOPS[arc.colorVar] || ['#fff', `var(${arc.colorVar})`];
                return (
                  <linearGradient key={arc.key} id={`country-donut-grad-${i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={light} />
                    <stop offset="100%" stopColor={dark} />
                  </linearGradient>
                );
              })}
              <radialGradient id="country-donut-center-grad" cx="35%" cy="30%" r="75%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#f1eeff" />
              </radialGradient>
            </defs>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className="pr-donut-track" strokeWidth={STROKE} fill="none" />
            {arcs.map((arc, i) => (
              <circle
                key={arc.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                strokeWidth={STROKE}
                strokeLinecap="round"
                style={{ stroke: `url(#country-donut-grad-${i})` }}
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
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R - STROKE / 2 - 8} fill="url(#country-donut-center-grad)" className="pr-donut-center-disc" />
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