import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { getAnalyticsJobDetails } from '../../api';

const STATUS_LABEL = {
  running: 'Running',
  searching: 'Running',
  scraping: 'Running',
  pending: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};
const ACTIVE = ['running', 'pending', 'searching', 'scraping'];

const SOURCE_LABEL = { google: 'Google', shopify_catalog: 'Catalog', custom_query: 'Custom Query' };
const SOURCE_CHIP = { google: 'google', shopify_catalog: 'catalogue', custom_query: 'custom-query' };

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// Popup opened by clicking a row in "Recent Scraping Activity". Shows what the
// user searched for, and every ZIP as a chip:
//   green = its leads were fully extracted,
//   red   = failed / not reached / stopped early (cancelled or failed job) — the
//           user can re-run just these,
//   grey  = still in progress.
export default function JobDetailModal({ jobId, onClose }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  // Load, and keep refreshing while the search is still running.
  useEffect(() => {
    let cancelled = false;
    let timer = null;

    async function load() {
      try {
        const res = await getAnalyticsJobDetails(jobId);
        if (cancelled) return;
        setData(res);
        setError(null);
        if (ACTIVE.includes(res?.job?.status)) timer = setTimeout(load, 5000);
      } catch (err) {
        if (cancelled) return;
        setError(err?.response?.data?.error || err.message || 'Unable to load details.');
      }
    }
    load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [jobId]);

  // Escape closes + lock page scroll while open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const job = data?.job;
  const zips = data?.zips || [];
  const summary = data?.summary || { total: 0, success: 0, failed: 0, pending: 0 };
  const failedZips = useMemo(() => zips.filter((z) => z.state === 'failed').map((z) => z.zip), [zips]);
  const isActive = job ? ACTIVE.includes(job.status) : false;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(failedZips.join(', '));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable — ignore */
    }
  };

  // Opens the search page pre-filled with the same query, but ONLY the red ZIPs.
  const handleRerun = () => {
    if (!job) return;
    const isCustom = job.source === 'custom_query';
    const rerun = {
      source: job.source,
      countryCode: job.countryCode || undefined,
      countryName: job.countryName || undefined,
      productType: isCustom ? undefined : job.niche || '',
      customQuery: isCustom ? job.customQuery || job.niche || '' : undefined,
      ...(data.isBatch ? { zipCodes: failedZips } : { town: job.town || '' }),
    };
    onClose();
    navigate(isCustom ? '/custom-query' : '/generate', { state: { rerun } });
  };

  const notFinishedOk = job && !ACTIVE.includes(job.status) && job.status !== 'completed';

  return createPortal(
    <div
      className="pr-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pr-modal" role="dialog" aria-modal="true" aria-label="Search details">
        <div className="pr-modal-head">
          <h3>Search details</h3>
          <button type="button" className="pr-modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="pr-modal-body">
          {error ? (
            <div className="pr-empty">Unable to load details. {error}</div>
          ) : !job ? (
            <div className="pr-skel pr-skel-table" />
          ) : (
            <>
              <div className="pr-detail-top">
                <span className={`pr-source-chip pr-source-${SOURCE_CHIP[job.source] || 'google'}`}>
                  {SOURCE_LABEL[job.source] || 'Google'}
                </span>
                <span className={`pr-status-pill pr-status-${job.status}`}>
                  <i className="pr-status-dot" />
                  {STATUS_LABEL[job.status] || job.status}
                </span>
                <span className="pr-td-muted pr-detail-date">Started {formatDateTime(job.createdAt)}</span>
              </div>

              <div className="pr-detail-grid">
                <div>
                  <span className="pr-detail-label">Country</span>
                  <span className="pr-detail-value">{job.countryName || job.countryCode || '—'}</span>
                </div>
                <div>
                  <span className="pr-detail-label">{job.source === 'custom_query' ? 'Search query' : 'Niche'}</span>
                  <span className="pr-detail-value">
                    {(job.source === 'custom_query' ? job.customQuery || job.niche : job.niche) || '—'}
                  </span>
                </div>
                {!data.isBatch && job.town && (
                  <div>
                    <span className="pr-detail-label">Town / ZIP</span>
                    <span className="pr-detail-value">{job.town}</span>
                  </div>
                )}
              </div>

              <div className="pr-detail-stats">
                <div className="pr-detail-stat">
                  <strong>{job.leadsFound}</strong>
                  <span>Leads found</span>
                </div>
                <div className="pr-detail-stat pr-detail-stat-ok">
                  <strong>{job.successfulCount}</strong>
                  <span>With contact info</span>
                </div>
                <div className="pr-detail-stat">
                  <strong>{job.failedCount}</strong>
                  <span>No contact info</span>
                </div>
              </div>

              {job.searchQuery && (
                <div className="pr-detail-query">
                  <span className="pr-detail-label">Full search query</span>
                  <code>{job.searchQuery}</code>
                </div>
              )}

              {job.error && job.status === 'failed' && <div className="pr-detail-error">{job.error}</div>}

              {zips.length > 0 ? (
                <>
                  <div className="pr-zip-head">
                    <h4>{data.isBatch ? `ZIP codes (${summary.total})` : 'Town / ZIP'}</h4>
                    <div className="pr-zip-legend">
                      <span className="pr-zip-legend-item pr-zip-ok">{summary.success} done</span>
                      {summary.failed > 0 && <span className="pr-zip-legend-item pr-zip-bad">{summary.failed} need re-run</span>}
                      {summary.pending > 0 && <span className="pr-zip-legend-item pr-zip-wait">{summary.pending} in progress</span>}
                    </div>
                  </div>

                  <div className="pr-zip-list">
                    {zips.map((z) => (
                      <span
                        key={z.zip}
                        className={`pr-zip-chip pr-zip-chip-${z.state}`}
                        title={z.reason || (z.state === 'success' ? 'Leads extracted' : 'In progress')}
                      >
                        <i className="pr-zip-dot" />
                        {z.zip}
                        {z.state === 'failed' && z.reason && <small>{z.reason}</small>}
                      </span>
                    ))}
                  </div>

                  {failedZips.length > 0 && !isActive && (
                    <div className="pr-zip-actions">
                      <button type="button" className="btn btn-primary btn-compact" onClick={handleRerun}>
                        Re-run {failedZips.length} failed {failedZips.length === 1 ? 'ZIP' : 'ZIPs'}
                      </button>
                      <button type="button" className="btn btn-secondary btn-compact" onClick={handleCopy}>
                        {copied ? 'Copied ✓' : 'Copy failed ZIPs'}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className={`pr-outcome pr-outcome-${isActive ? 'wait' : notFinishedOk ? 'bad' : 'ok'}`}>
                    <i className="pr-zip-dot" />
                    <div>
                      <strong>
                        {isActive
                          ? 'Search in progress'
                          : job.status === 'completed'
                          ? 'Search completed'
                          : job.status === 'cancelled'
                          ? 'Search was cancelled before it finished'
                          : 'Search failed'}
                      </strong>
                      <span>
                        No ZIP codes were added, so this ran as one search for the whole country
                        {notFinishedOk ? ` — ${job.leadsFound} lead${job.leadsFound === 1 ? '' : 's'} collected before it stopped.` : '.'}
                      </span>
                    </div>
                  </div>
                  {notFinishedOk && (
                    <div className="pr-zip-actions">
                      <button type="button" className="btn btn-primary btn-compact" onClick={handleRerun}>
                        Run this search again
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}