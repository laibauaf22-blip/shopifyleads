import React, { useEffect, useState } from 'react';
import JobDetailModal from './JobDetailModal.jsx';

// How many rows show before "Show more" reveals the rest — same idea/value
// as QueriesTable.jsx's PREVIEW_ROWS, so both tables on this page behave
// consistently.
const PREVIEW_ROWS = 10;

const STATUS_LABEL = {
  running: 'Running',
  searching: 'Running',
  scraping: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// completedAt - createdAt, formatted as "2m 15s" / "1h 04m" — matches the
// target design's "Duration" column. Still-running jobs (no completedAt)
// show "—" rather than a misleading duration.
function formatDuration(startValue, endValue) {
  if (!startValue || !endValue) return '—';
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (isNaN(start) || isNaN(end) || end < start) return '—';
  const totalSeconds = Math.round((end - start) / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

export default function RecentActivity({ jobs, loading }) {
  const [showAll, setShowAll] = useState(false);
  // Id of the search whose detail popup is open (click a row to open it).
  const [selectedJobId, setSelectedJobId] = useState(null);

  // Collapse back to the preview whenever the underlying jobs change (e.g.
  // the day/week/month range tab is switched), so a previously-expanded
  // table doesn't stay stuck open showing a stale/mismatched row count.
  useEffect(() => {
    setShowAll(false);
  }, [jobs]);

  const visible = showAll ? jobs : (jobs || []).slice(0, PREVIEW_ROWS);

  return (
    <div className="pr-card pr-recent-card">
      <div className="pr-card-head">
        <h3>Recent Scraping Activity</h3>
      </div>

      {loading ? (
        <div className="pr-skel pr-skel-table" />
      ) : !jobs || jobs.length === 0 ? (
        <div className="pr-empty">No lead activity for this period.</div>
      ) : (
        <div className="pr-table-wrap">
          {/* Once expanded, the table sits inside a fixed-height scroll box
              (.pr-table-scroll, same pattern as QueriesTable.jsx) instead of
              rendering every row inline — keeps a long activity list from
              stretching the whole page down and looking messy. The header
              row stays pinned while scrolling. Collapsed/preview mode
              doesn't need this, so it's skipped then. */}
          <div className={showAll ? 'pr-table-scroll' : undefined}>
            <table className="pr-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Source</th>
                  <th>Location</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Leads</th>
                  <th>Success Rate</th>
                  <th>Duration</th>
                  <th>Started</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((job, i) => {
                  const successful = job.successfulCount ?? 0;
                  const failed = job.failedCount ?? 0;
                  const leads = successful + failed;
                  const successRate = leads > 0 ? `${Math.round((successful / leads) * 100)}%` : '—';
                  const sourceLabel =
                    job.source === 'shopify_catalog' ? 'Catalog' : job.source === 'custom_query' ? 'Custom Query' : 'Google';
                  const typeLabel = job.source === 'shopify_catalog' ? 'Catalogs' : 'Leads';
                  const sourceChipClass =
                    job.source === 'shopify_catalog' ? 'catalogue' : job.source === 'custom_query' ? 'custom-query' : 'google';

                  return (
                    <tr
                      key={job.id}
                      className="pr-row-clickable"
                      onClick={() => setSelectedJobId(job.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedJobId(job.id);
                        }
                      }}
                      tabIndex={0}
                      title="Click to see the query and ZIP results"
                    >
                      <td className="pr-td-muted">{i + 1}</td>
                      <td>
                        <span className={`pr-source-chip pr-source-${sourceChipClass}`}>
                          {sourceLabel}
                        </span>
                      </td>
                      <td>{job.countryName || job.countryCode || '—'}</td>
                      <td className="pr-td-muted">{typeLabel}</td>
                      <td>
                        <span className={`pr-status-pill pr-status-${job.status}`}>
                          <i className="pr-status-dot" />
                          {STATUS_LABEL[job.status] || job.status}
                        </span>
                      </td>
                      <td className="pr-td-num pr-td-strong">{leads}</td>
                      <td className="pr-td-num">{successRate}</td>
                      <td className="pr-td-muted">{formatDuration(job.createdAt, job.completedAt)}</td>
                      <td className="pr-td-muted">{formatDate(job.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!showAll && jobs.length > PREVIEW_ROWS && (
            <div className="show-more-row">
              <button type="button" className="btn-show-more" onClick={() => setShowAll(true)}>
                Show more activity
                <span className="btn-show-more-count">+{jobs.length - PREVIEW_ROWS}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {selectedJobId && <JobDetailModal jobId={selectedJobId} onClose={() => setSelectedJobId(null)} />}
    </div>
  );
}