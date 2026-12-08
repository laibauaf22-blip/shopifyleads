import React from 'react';

// Same icon-glyph pattern as components/analytics/AnalyticsSummary.jsx —
// small inline SVGs, no icon-library dependency.
const ICONS = {
  totalLeads: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
      <circle cx="10" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  activeUsers: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.42 3.58-8 8-8s8 3.58 8 8" />
    </svg>
  ),
  totalSearches: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  serperCredits: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  ),
};

function severityColor(pctUsed) {
  if (pctUsed >= 90) return 'var(--danger)';
  if (pctUsed >= 70) return '#f5a623';
  return 'var(--accent-green, var(--teal))';
}

/**
 * Top KPI row for the admin dashboard — mirrors
 * components/analytics/AnalyticsSummary.jsx's 4-card layout/animation, but
 * site-wide numbers (every user combined) instead of one user's own.
 *
 * `overview` is a raw /api/admin/overview response ({ totalLeads,
 * activeUsers, totalJobs, ... }); `serperUsage` is the `keys` array from
 * /api/admin/serper-usage ({ index, used, limit, remaining, percentUsed }).
 * The Serper Credits card additionally shows a small progress bar for the
 * combined "% of all keys' credits used" — the one card in this row where
 * a raw number alone doesn't tell the full story (2500 remaining reads
 * very differently on a 1-key vs 5-key deployment).
 */
export default function AdminKpiCards({ overview, serperUsage, loading }) {
  const totalLimit = (serperUsage || []).reduce((sum, k) => sum + (k.limit || 0), 0);
  const totalRemaining = (serperUsage || []).reduce((sum, k) => sum + (k.remaining || 0), 0);
  const overallPctUsed = totalLimit > 0 ? Math.round(((totalLimit - totalRemaining) / totalLimit) * 100) : 0;

  const cards = [
    { key: 'totalLeads', label: 'Total Leads', color: 'sky', value: overview?.totalLeads },
    { key: 'activeUsers', label: 'Active Users', color: 'teal', value: overview?.activeUsers },
    { key: 'totalSearches', label: 'Total Searches', color: 'coral', value: overview?.totalJobs },
  ];

  return (
    <div className="pr-summary-grid">
      {cards.map((c, i) => (
        <div className={`pr-summary-card pr-summary-card--${c.color}`} key={c.key} style={{ animationDelay: `${i * 60}ms` }}>
          <span className={`pr-summary-icon pr-summary-icon--${c.color}`}>{ICONS[c.key]}</span>
          <div className="pr-summary-label">{c.label}</div>
          <div className="pr-summary-value">
            {loading ? <span className="pr-skel pr-skel-num" /> : (c.value ?? 0).toLocaleString()}
          </div>
        </div>
      ))}

      <div className="pr-summary-card pr-summary-card--violet" style={{ animationDelay: '180ms' }}>
        <span className="pr-summary-icon pr-summary-icon--violet">{ICONS.serperCredits}</span>
        <div className="pr-summary-label">Serper Credits Left</div>
        <div className="pr-summary-value">
          {loading ? <span className="pr-skel pr-skel-num" /> : totalRemaining.toLocaleString()}
        </div>
        {!loading && totalLimit > 0 && (
          <div className="pr-bar-track" style={{ marginTop: 10 }}>
            <div
              className="pr-bar-fill"
              style={{ width: `${overallPctUsed}%`, background: severityColor(overallPctUsed) }}
            />
          </div>
        )}
        {!loading && totalLimit > 0 && (
          <div className="pr-td-muted" style={{ fontSize: 12, marginTop: 4 }}>
            {overallPctUsed}% of {totalLimit.toLocaleString()} credits used across {serperUsage.length} key
            {serperUsage.length === 1 ? '' : 's'}
          </div>
        )}
      </div>
    </div>
  );
}