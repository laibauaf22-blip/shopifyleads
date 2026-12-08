import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { useAuthUser } from '../utils/auth.js';
import { getSearchHistory } from '../api';
import { pageMotionProps } from '../utils/pageTransition.js';
// Reuses the Progress Report page's existing classes (pr-page, pr-card,
// pr-table, pr-status-pill, pr-source-chip, etc.) so this page matches the
// rest of the app without duplicating all that CSS — only the few bits
// that are unique to this page (tabs spacing, pagination) live in
// searchHistory.css.
import './progressReport.css';
import './searchHistory.css';

const PAGE_SIZE = 20;

const RANGE_TABS = [
  { key: 'day', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'year', label: 'This Year' },
  { key: 'all', label: 'All Time' },
];

const STATUS_LABEL = {
  running: 'Running',
  searching: 'Running',
  scraping: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function SearchHistoryPage() {
  const user = useAuthUser();
  const [range, setRange] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const inFlightRef = useRef(false);

  const load = useCallback(async (r, p) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    try {
      const result = await getSearchHistory(r, p, PAGE_SIZE);
      setData(result);
      setError(null);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to load search history.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(range, page);
  }, [range, page, load]);

  // Any time the range filter changes, jump back to page 1 (a stale page
  // number from a different filter would otherwise show an empty table).
  useEffect(() => {
    setPage(1);
  }, [range]);

  // Post-login only — same pattern as ProgressReportPage.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const jobs = data?.jobs || [];
  const totalPages = data?.totalPages || 1;
  const total = data?.total || 0;

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <h1>Search History</h1>
              <p>Every search you've run, kept on record, filter it by day, month, or year.</p>
            </div>
          </div>

          <div className="pr-tabs pr-tabs--pill sh-tabs">
            {RANGE_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`pr-tab${range === t.key ? ' is-active' : ''}`}
                onClick={() => setRange(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error ? (
            <div className="pr-card pr-error-card">
              <p>Unable to load search history. {error}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={() => load(range, page)}>
                Retry
              </button>
            </div>
          ) : (
            <div className="pr-card pr-recent-card">
              <div className="pr-card-head">
                <h3>
                  {total} search{total === 1 ? '' : 'es'} found
                </h3>
              </div>

              {loading ? (
                <div className="pr-skel pr-skel-table" />
              ) : jobs.length === 0 ? (
                <div className="pr-empty">No searches found for this period.</div>
              ) : (
                <>
                  <div className="pr-table-wrap">
                    <table className="pr-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Source</th>
                          <th>Niche / Product</th>
                          <th>Location</th>
                          <th>Status</th>
                          <th>Leads Found</th>
                          <th>Searched On</th>
                        </tr>
                      </thead>
                      <tbody>
                        {jobs.map((job, i) => {
                          const sourceLabel = job.source === 'shopify_catalog' ? 'Catalog' : 'Google';
                          const location =
                            [job.zipCode, job.countryName || job.countryCode].filter(Boolean).join(', ') || '—';

                          return (
                            <tr key={job.id}>
                              <td className="pr-td-muted">{(page - 1) * PAGE_SIZE + i + 1}</td>
                              <td>
                                <span
                                  className={`pr-source-chip pr-source-${
                                    job.source === 'shopify_catalog' ? 'catalogue' : 'google'
                                  }`}
                                >
                                  {sourceLabel}
                                </span>
                              </td>
                              <td>{job.niche || job.productType || '—'}</td>
                              <td className="pr-td-muted">{location}</td>
                              <td>
                                <span className={`pr-status-pill pr-status-${job.status}`}>
                                  <i className="pr-status-dot" />
                                  {STATUS_LABEL[job.status] || job.status}
                                </span>
                              </td>
                              <td className="pr-td-num pr-td-strong">{job.leadsFound ?? 0}</td>
                              <td className="pr-td-muted">{formatDateTime(job.createdAt)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {totalPages > 1 && (
                    <div className="sh-pagination">
                      <button
                        type="button"
                        className="btn btn-secondary btn-compact"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(p - 1, 1))}
                      >
                        Previous
                      </button>
                      <span className="sh-page-info">
                        Page {page} of {totalPages}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-compact"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}