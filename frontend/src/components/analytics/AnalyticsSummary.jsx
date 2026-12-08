import React from 'react';

// Small inline icons — no extra dependency needed just for 4 glyphs.
const ICONS = {
  totalLeads: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
      <circle cx="10" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  successful: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.5 2.5L16 9.5" />
    </svg>
  ),
  failed: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  saved: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 13.75" />
    </svg>
  ),
};

// Trend arrow — up (good) or down. `good` flips which color reads as
// "positive" (e.g. a drop in Failed is a good thing, styled green).
function Trend({ value, good }) {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  const up = value >= 0;
  const positive = good ? up : !up;
  return (
    <span className={`pr-summary-trend ${positive ? 'is-up' : 'is-down'}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        {up ? <polyline points="18 15 12 9 6 15" /> : <polyline points="6 9 12 15 18 9" />}
      </svg>
      {Math.abs(value).toFixed(1)}% vs last period
    </span>
  );
}

// Four top summary cards. Numbers come from the /api/analytics/overview
// response; `trends` (optional) comes from comparing the current window
// against the immediately-preceding window of equal length (see
// pages/ProgressReportPage.jsx — computeTrends()).
export default function AnalyticsSummary({ overview, trends, loading }) {
  const cards = [
    { key: 'totalLeads', label: 'Total Leads', color: 'violet', good: true },
    { key: 'successful', label: 'Successful', color: 'teal', good: true },
    { key: 'failed', label: 'Failed', color: 'coral', good: false },
    { key: 'saved', label: 'Saved', color: 'sky', good: true },
  ];

  return (
    <div className="pr-summary-grid">
      {cards.map((c, i) => (
        <div
          className={`pr-summary-card pr-summary-card--${c.color}`}
          key={c.key}
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <span className={`pr-summary-icon pr-summary-icon--${c.color}`}>{ICONS[c.key]}</span>
          <div className="pr-summary-label">{c.label}</div>
          <div className="pr-summary-value">
            {loading ? <span className="pr-skel pr-skel-num" /> : (overview?.[c.key] ?? 0).toLocaleString()}
          </div>
          {!loading && trends && <Trend value={trends[c.key]} good={c.good} />}
        </div>
      ))}
    </div>
  );
}