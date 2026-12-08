import React, { useEffect, useMemo, useState } from 'react';

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// How long a search actually took: completedAt - createdAt for a finished
// job (completed/failed/cancelled — leadPersistenceService.js stamps
// completedAt on every terminal state, not just success), or "still going"
// elapsed time for one that's currently running. ms -> "Ns" / "Nm Ss" /
// "Nh Nm", whichever units are actually needed (no leading "0h"/"0m").
function durationMs(row) {
  const started = new Date(row.createdAt).getTime();
  if (isNaN(started)) return 0;
  const finished = row.completedAt ? new Date(row.completedAt).getTime() : Date.now();
  return Math.max(finished - started, 0);
}

function formatDuration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// Local-timezone yyyy-mm-dd for a row's createdAt, so it can be compared
// directly against a <input type="date"> value (which is also
// yyyy-mm-dd, in the user's local calendar — not UTC).
function dateKey(value) {
  const d = new Date(value);
  if (isNaN(d)) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

const STATUS_LABEL = {
  running: 'Running',
  searching: 'Running',
  scraping: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

// query = niche/customQuery + country + town/zip, joined into one readable
// string for the "Query" column and also used as the sort key for it.
function queryLabel(row) {
  const parts = [row.niche || row.productType, row.countryName, row.zipCode].filter(Boolean);
  return parts.length ? parts.join(' · ') : '—';
}

const COLUMNS = [
  { key: 'user', label: 'User', getValue: (r) => (r.userName || r.userEmail || '').toLowerCase() },
  { key: 'query', label: 'Query', getValue: (r) => queryLabel(r).toLowerCase() },
  { key: 'status', label: 'Status', getValue: (r) => r.status || '' },
  { key: 'leadsFound', label: 'Leads Found', getValue: (r) => r.leadsFound || 0, numeric: true },
  { key: 'duration', label: 'Duration', getValue: (r) => durationMs(r), numeric: true },
  { key: 'createdAt', label: 'Date', getValue: (r) => new Date(r.createdAt).getTime() || 0, numeric: true },
];

function SortArrow({ direction }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        display: 'inline-block', // overrides the global `svg { display: block }`
        // reset (styles.css) which was dropping this arrow onto its own
        // line under the column label instead of sitting beside it.
        width: 11,
        height: 11,
        marginLeft: 4,
        verticalAlign: 'middle',
      }}
    >
      {direction === 'asc' ? <polyline points="6 15 12 9 18 15" /> : <polyline points="6 9 12 15 18 9" />}
    </svg>
  );
}

// How many rows are visible before the "Show more" button reveals the
// rest. Same idea as LeadsPage's PREVIEW_ROWS — keep the first render
// short, let the user opt into the full (already-fetched) list.
const PREVIEW_ROWS = 20;

/**
 * "Which user ran which search, and how many leads it found" — sortable
 * table fed by /api/admin/queries's `rows` array (one row per Job). Sorts
 * client-side (the page already fetches a bounded, range-scoped page of
 * rows — see AdminDashboardPage.jsx's getAdminQueries(range, ...) call —
 * so re-sorting what's already on screen needs no extra request).
 * Defaults to newest-first (createdAt desc), same as every other
 * date-ordered list in this app. Only the first PREVIEW_ROWS rows render
 * initially; a "Show more" button (same pattern/classes as the leads
 * table) reveals the rest without another network request.
 */
export default function QueriesTable({ rows, loading }) {
  const [sortKey, setSortKey] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [showAll, setShowAll] = useState(false);

  // --- Filters: user name, search query, date — all client-side over the
  // already-fetched `rows` page (same "no extra request" reasoning as the
  // sort above). ---
  const [filterUser, setFilterUser] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');

  const hasActiveFilters = Boolean(filterUser || filterQuery || filterDate);

  const clearFilters = () => {
    setFilterUser('');
    setFilterQuery('');
    setFilterDate('');
  };

  const filtered = useMemo(() => {
    const list = rows || [];
    const userNeedle = filterUser.trim().toLowerCase();
    const queryNeedle = filterQuery.trim().toLowerCase();
    return list.filter((row) => {
      if (userNeedle) {
        const userHay = `${row.userName || ''} ${row.userEmail || ''}`.toLowerCase();
        if (!userHay.includes(userNeedle)) return false;
      }
      if (queryNeedle) {
        if (!queryLabel(row).toLowerCase().includes(queryNeedle)) return false;
      }
      if (filterDate) {
        if (dateKey(row.createdAt) !== filterDate) return false;
      }
      return true;
    });
  }, [rows, filterUser, filterQuery, filterDate]);

  const sorted = useMemo(() => {
    const col = COLUMNS.find((c) => c.key === sortKey) || COLUMNS[COLUMNS.length - 1];
    const list = [...filtered];
    list.sort((a, b) => {
      const av = col.getValue(a);
      const bv = col.getValue(b);
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [filtered, sortKey, sortDir]);

  // Collapse back to the preview whenever the underlying rows, filters, or
  // sort change, so switching the day/week/month tab (or re-sorting/
  // re-filtering a long list) doesn't leave the table stuck fully expanded.
  useEffect(() => {
    setShowAll(false);
  }, [rows, sortKey, sortDir, filterUser, filterQuery, filterDate]);

  const visible = showAll ? sorted : sorted.slice(0, PREVIEW_ROWS);

  function handleSort(key) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      // Numeric columns (leads, date) read better starting descending
      // ("most leads first", "newest first"); text columns start ascending.
      const col = COLUMNS.find((c) => c.key === key);
      setSortDir(col?.numeric ? 'desc' : 'asc');
    }
  }

  return (
    <div className="pr-card pr-recent-card">
      <div className="pr-card-head">
        <h3>Recent Searches (All Users)</h3>
      </div>

      {/* Filter bar — user, query, and date, all combinable. Hidden while
          the initial page is loading or there's nothing at all to filter. */}
      {!loading && rows && rows.length > 0 && (
        <div className="pr-filters">
          <label className="pr-filter-field">
            <SearchIcon />
            <input
              type="text"
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              placeholder="Filter by user…"
              aria-label="Filter by user"
            />
          </label>
          <label className="pr-filter-field">
            <SearchIcon />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter by search query…"
              aria-label="Filter by search query"
            />
          </label>
          <label className="pr-filter-field pr-filter-field-date">
            <CalendarIcon />
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              aria-label="Filter by date"
            />
          </label>
          {hasActiveFilters && (
            <button type="button" className="pr-filter-clear" onClick={clearFilters}>
              <ClearIcon />
              Clear filters
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="pr-skel pr-skel-table" />
      ) : !rows || rows.length === 0 ? (
        <div className="pr-empty">No searches for this period.</div>
      ) : sorted.length === 0 ? (
        <div className="pr-empty">No searches match your filters.</div>
      ) : (
        <div className="pr-table-wrap">
          {/* Once expanded, the table sits inside a fixed-height scroll
              box (.pr-table-scroll) instead of rendering every row inline
              — otherwise "Show more" on a big list (500+ rows) stretched
              the whole card/page way down. The header row stays pinned
              (position: sticky) while scrolling. Collapsed/preview mode
              (<= PREVIEW_ROWS) doesn't need this, so it's skipped then. */}
          <div className={showAll ? 'pr-table-scroll' : undefined}>
            <table className="pr-table">
              <thead>
                <tr>
                  {COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      onClick={() => handleSort(col.key)}
                      style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
                      title="Click to sort"
                    >
                      {col.label}
                      {sortKey === col.key && <SortArrow direction={sortDir} />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.jobId}>
                    <td className="pr-td-strong">{row.userName || row.userEmail || `User #${row.userId}`}</td>
                    <td>{queryLabel(row)}</td>
                    <td>
                      <span className={`pr-status-pill pr-status-${row.status}`}>
                        <i className="pr-status-dot" />
                        {STATUS_LABEL[row.status] || row.status}
                      </span>
                    </td>
                    <td className="pr-td-num pr-td-strong">{row.leadsFound}</td>
                    <td className="pr-td-muted">
                      {row.completedAt ? (
                        formatDuration(durationMs(row))
                      ) : (
                        <span className="pr-status-running-text">Running…</span>
                      )}
                    </td>
                    <td className="pr-td-muted">{formatDate(row.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!showAll && sorted.length > PREVIEW_ROWS && (
            <div className="show-more-row">
              <button type="button" className="btn-show-more" onClick={() => setShowAll(true)}>
                Show more searches
                <span className="btn-show-more-count">+{sorted.length - PREVIEW_ROWS}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}