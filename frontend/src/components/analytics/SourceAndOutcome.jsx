import React from 'react';

function Bar({ label, value, total, colorClass }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="pr-bar-row">
      <div className="pr-bar-row-head">
        <span>{label}</span>
        <span>{value.toLocaleString()} ({pct}%)</span>
      </div>
      <div className="pr-bar-track">
        <div className={`pr-bar-fill ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function SourceBreakdown({ sources, loading }) {
  const google = sources?.google || 0;
  const catalogue = sources?.catalogue || 0;
  const total = google + catalogue;

  return (
    <div className="pr-card">
      <div className="pr-card-head">
        <h3>Google vs Catalogue</h3>
      </div>
      {loading ? (
        <div className="pr-skel pr-skel-bars" />
      ) : total === 0 ? (
        <div className="pr-empty">No lead activity for this period.</div>
      ) : (
        <>
          <Bar label="Google Search" value={google} total={total} colorClass="pr-fill-sky" />
          <Bar label="Shopify Catalog" value={catalogue} total={total} colorClass="pr-fill-violet" />
        </>
      )}
    </div>
  );
}

export function SuccessFailure({ overview, loading }) {
  const successful = overview?.successful || 0;
  const failed = overview?.failed || 0;
  const total = successful + failed;
  const rate = total > 0 ? Math.round((successful / total) * 100) : 0;

  return (
    <div className="pr-card">
      <div className="pr-card-head">
        <h3>Success Rate</h3>
      </div>
      {loading ? (
        <div className="pr-skel pr-skel-bars" />
      ) : total === 0 ? (
        <div className="pr-empty">No lead activity for this period.</div>
      ) : (
        <>
          <div className="pr-rate-display">{rate}%</div>
          <Bar label="Successful" value={successful} total={total} colorClass="pr-fill-teal" />
          <Bar label="Failed" value={failed} total={total} colorClass="pr-fill-coral" />
        </>
      )}
    </div>
  );
}

export function SavedBreakdown({ saved, loading }) {
  const entries = Object.entries(saved || {});
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  const labelMap = { excel: 'Excel', google_sheets: 'Google Sheets', database: 'Database', other: 'Other' };
  const colorMap = { excel: 'pr-fill-teal', google_sheets: 'pr-fill-sky', database: 'pr-fill-violet', other: 'pr-fill-coral' };

  return (
    <div className="pr-card">
      <div className="pr-card-head">
        <h3>Saved Destinations</h3>
      </div>
      {loading ? (
        <div className="pr-skel pr-skel-bars" />
      ) : entries.length === 0 || total === 0 ? (
        <div className="pr-empty">No leads have been exported yet.</div>
      ) : (
        entries.map(([dest, count]) => (
          <Bar
            key={dest}
            label={labelMap[dest] || dest}
            value={count}
            total={total}
            colorClass={colorMap[dest] || 'pr-fill-sky'}
          />
        ))
      )}
    </div>
  );
}