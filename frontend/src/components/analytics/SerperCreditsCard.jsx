import React from 'react';

// Same 3-tier severity coloring as AdminKpiCards.jsx's overall progress
// bar — green while there's plenty of headroom, amber approaching the
// 95%-of-allotment switch threshold (see backend/config.js
// serperKeySwitchThreshold), red once a key is effectively exhausted.
function severityColor(pctUsed) {
  if (pctUsed >= 90) return 'var(--danger)';
  if (pctUsed >= 70) return '#f5a623';
  return 'var(--accent-green, var(--teal))';
}

/**
 * One progress bar per configured Serper.dev API key — used/remaining
 * credits and % used, fed directly by /api/admin/serper-usage's `keys`
 * array ({ index, used, limit, remaining, percentUsed } — see
 * backend/services/serperKeyManager.js#getUsageSnapshot). Reuses the same
 * pr-bar-track/pr-bar-fill visual as the horizontal bars elsewhere in this
 * app, just colored by severity instead of a fixed category color.
 */
export default function SerperCreditsCard({ keys, loading }) {
  return (
    <div className="pr-card">
      <div className="pr-card-head">
        <h3>Serper Key Usage</h3>
      </div>

      {loading ? (
        <div className="pr-skel pr-skel-bars" />
      ) : !keys || keys.length === 0 ? (
        <div className="pr-empty">No Serper keys configured.</div>
      ) : (
        <div className="pr-bar-list-scroll">
          {keys.map((k) => (
            <div className="pr-bar-row" key={k.index}>
              <div className="pr-bar-row-head">
                <span>Key #{k.index + 1}</span>
                <span>
                  {k.used.toLocaleString()} / {k.limit.toLocaleString()} ({k.percentUsed}%)
                </span>
              </div>
              <div className="pr-bar-track">
                <div
                  className="pr-bar-fill"
                  style={{ width: `${Math.min(k.percentUsed, 100)}%`, background: severityColor(k.percentUsed) }}
                />
              </div>
              <div className="pr-td-muted" style={{ fontSize: 12, marginTop: 4 }}>
                {k.remaining.toLocaleString()} credits remaining
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}