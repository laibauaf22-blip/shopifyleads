import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { useAuthUser } from '../utils/auth.js';
import { getAdminUserDetail } from '../api';
import { pageMotionProps } from '../utils/pageTransition.js';
// Same "pr-*" classes (cards, tabs, tables, skeletons) the rest of the
// admin/reporting pages already share, plus the small pagination bits from
// Search History — this page is effectively "Search History, but an admin
// looking at someone else's account" so it reuses both stylesheets as-is.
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

/**
 * Admin-only per-user drill-down — reached by clicking a name in the
 * dashboard's "Leads by User" card (see components/analytics/
 * UsersComparisonBarChart.jsx), which links to /admin/users/:userId.
 * Shows EVERYTHING that one user has searched: niche/product, location,
 * source, status, leads found, and exactly when — filterable by the same
 * day/week/month/year/all-time buckets as the user-facing Search History
 * page, and paginated the same way. Backed by GET /api/admin/users/:userId
 * (see backend/src/controllers/adminController.js#getUserDetail), which
 * sits behind the same requireAdmin middleware as every other /admin/*
 * route — a non-admin (or logged-out visitor) gets bounced the same way
 * AdminDashboardPage.jsx already does.
 */
export default function AdminUserDetailPage() {
  const authUser = useAuthUser();
  const { userId } = useParams();
  const [range, setRange] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(null);

  const inFlightRef = useRef(false);

  const load = useCallback(
    async (r, p) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setLoading(true);
      try {
        const result = await getAdminUserDetail(userId, r, p, PAGE_SIZE);
        setData(result);
        setError(null);
        setAccessDenied(false);
      } catch (err) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          setAccessDenied(true);
        } else {
          setError(err?.response?.data?.error || err.message || 'Unable to load this user.');
        }
      } finally {
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    load(range, page);
  }, [range, page, load]);

  // Any time the range filter (or the userId in the URL) changes, jump
  // back to page 1 — a stale page number from a different filter/user
  // would otherwise show an empty table.
  useEffect(() => {
    setPage(1);
  }, [range, userId]);

  if (!authUser) {
    return <Navigate to="/login" replace />;
  }
  if (accessDenied) {
    return <Navigate to="/" replace />;
  }

  const jobs = data?.jobs || [];
  const totalPages = data?.totalPages || 1;
  const total = data?.total || 0;
  const summary = data?.summary;
  const targetUser = data?.user;

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <Link to="/admin/dashboard" className="pr-td-muted" style={{ fontSize: 13, display: 'inline-block', marginBottom: 8 }}>
                Back to Admin Dashboard
              </Link>
              <h1>{targetUser?.name || targetUser?.email || (loading ? 'Loading…' : 'User')}</h1>
              <p>{targetUser?.email ? `${targetUser.email} · every search this user has run` : 'Full search history for this user.'}</p>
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
              <p>Unable to load this user's activity. {error}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={() => load(range, page)}>
                Retry
              </button>
            </div>
          ) : (
            <>
              <div className="pr-summary-grid">
                <div className="pr-summary-card pr-summary-card--sky">
                  <div className="pr-summary-label">Total Searches</div>
                  <div className="pr-summary-value">
                    {loading ? <span className="pr-skel pr-skel-num" /> : (summary?.totalJobs ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="pr-summary-card pr-summary-card--teal">
                  <div className="pr-summary-label">Total Leads</div>
                  <div className="pr-summary-value">
                    {loading ? <span className="pr-skel pr-skel-num" /> : (summary?.totalLeads ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="pr-summary-card pr-summary-card--coral">
                  <div className="pr-summary-label">Successful</div>
                  <div className="pr-summary-value">
                    {loading ? <span className="pr-skel pr-skel-num" /> : (summary?.successful ?? 0).toLocaleString()}
                  </div>
                </div>
                <div className="pr-summary-card pr-summary-card--violet">
                  <div className="pr-summary-label">Failed</div>
                  <div className="pr-summary-value">
                    {loading ? <span className="pr-skel pr-skel-num" /> : (summary?.failed ?? 0).toLocaleString()}
                  </div>
                </div>
              </div>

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
            </>
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}