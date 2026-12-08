import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';

// Cycles through the app's existing fill gradients (see progressReport.css
// — .pr-fill-sky/teal/coral/violet) so N users get visually distinct bars
// without needing new CSS classes.
const FILL_CLASSES = ['pr-fill-sky', 'pr-fill-teal', 'pr-fill-coral', 'pr-fill-violet'];

// Each row links to /admin/users/:userId (see AdminUserDetailPage.jsx) —
// clicking a user here drills into everything THAT user has searched: what,
// when, source, status, leads found. Rendered as a <Link> (not a plain div
// + onClick) so it's still a real, ctrl/cmd-clickable, right-clickable <a>
// under the hood.
function Bar({ userId, label, sublabel, value, total, colorClass }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <Link to={`/admin/users/${userId}`} className="pr-bar-row pr-bar-row--link">
      <div className="pr-bar-row-head">
        <span>
          {label}
          {sublabel && <span className="pr-td-muted"> · {sublabel}</span>}
        </span>
        <span>
          {value.toLocaleString()} ({pct}%)
        </span>
      </div>
      <div className="pr-bar-track">
        <div className={`pr-bar-fill ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </Link>
  );
}

/**
 * "Which user pulled how many leads" — horizontal bar per user, same
 * bar-row visual language as components/analytics/SourceAndOutcome.jsx
 * (pr-bar-row / pr-bar-track / pr-bar-fill), just with N rows instead of a
 * fixed 2-3, and each row clickable through to that user's own detail page.
 * Fed by /api/admin/leads-by-user's `rows` array
 * ({ userId, name, email, leadsCount }).
 *
 * Shows EVERY user (already sorted desc by the backend) inside a
 * fixed-height (~6 rows tall) scrollable list — see .pr-bar-list-scroll in
 * progressReport.css — so a growing user base scrolls inside its own card
 * instead of stretching the card / breaking the dashboard grid layout.
 */
export default function UsersComparisonBarChart({ rows, loading }) {
  const { visible, total } = useMemo(() => {
    const all = rows || [];
    const sum = all.reduce((s, r) => s + (r.leadsCount || 0), 0);
    return { visible: all, total: sum };
  }, [rows]);

  return (
    <div className="pr-card">
      <div className="pr-card-head">
        <h3>Leads by User</h3>
      </div>

      {loading ? (
        <div className="pr-skel pr-skel-bars" />
      ) : visible.length === 0 ? (
        <div className="pr-empty">No leads for this period.</div>
      ) : (
        <div className="pr-bar-list-scroll">
          {visible.map((row, i) => (
            <Bar
              key={row.userId}
              userId={row.userId}
              label={row.name || row.email || `User #${row.userId}`}
              sublabel={row.name ? row.email : null}
              value={row.leadsCount}
              total={total}
              colorClass={FILL_CLASSES[i % FILL_CLASSES.length]}
            />
          ))}
        </div>
      )}
    </div>
  );
}