import React, { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { useAuthUser } from '../utils/auth.js';
import { getAdminGuestPreviews } from '../api';
import { pageMotionProps } from '../utils/pageTransition.js';
import './progressReport.css';
import './searchHistory.css';
import './guestLeads.css';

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
  pending: 'Running',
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
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// "Chrome on Windows" style label from a raw user-agent string (best effort).
function describeDevice(ua) {
  if (!ua) return '—';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iOS/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

function pagePath(url) {
  if (!url) return '—';
  try { return new URL(url).pathname; } catch { return url; }
}

/**
 * Admin-only page (/admin/guest-leads): every FREE PREVIEW search run by a visitor
 * who was NOT logged in on an industry page (/dentist-leads etc.), with the sample
 * leads (name, phone, email, website) that visitor was shown. Backed by
 * GET /api/admin/guest-previews, saved by backend/src/services/guestPreviewLogService.js.
 */
export default function AdminGuestLeadsPage() {
  const authUser = useAuthUser();
  const [range, setRange] = useState('all');
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [q, setQ] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [openId, setOpenId] = useState(null);
  const reqRef = useRef(0);

  // Wait a moment after typing before searching.
  useEffect(() => {
    const t = setTimeout(() => setQ(searchText.trim()), 350);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => { setPage(1); }, [range, q]);

  const load = useCallback(async () => {
    const id = ++reqRef.current;
    setLoading(true);
    try {
      const result = await getAdminGuestPreviews({ range, q, page, limit: PAGE_SIZE });
      if (id !== reqRef.current) return;
      setData(result);
      setError(null);
    } catch (err) {
      if (id !== reqRef.current) return;
      const status = err?.response?.status;
      if (status === 401 || status === 403) setAccessDenied(true);
      else setError(err?.response?.data?.error || err.message || 'Unable to load guest searches.');
    } finally {
      if (id === reqRef.current) setLoading(false);
    }
  }, [range, q, page]);

  useEffect(() => { load(); }, [load]);

  if (!authUser) return <Navigate to="/login" replace />;
  if (!authUser.isAdmin || accessDenied) return <Navigate to="/" replace />;

  const rows = data?.searches || [];
  const summary = data?.summary;
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;

  const num = (v) => (loading && !data ? <span className="pr-skel pr-skel-num" /> : (v ?? 0).toLocaleString());

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <Link to="/admin" className="pr-td-muted" style={{ fontSize: 13, display: 'inline-block', marginBottom: 8 }}>
                Back to Admin
              </Link>
              <h1>Guest Free Leads</h1>
              <p>Visitors who tried the free preview without logging in: what they searched and the sample leads they were shown.</p>
            </div>
          </div>

          <div className="gl-toolbar">
            <div className="pr-tabs pr-tabs--pill">
              {RANGE_TABS.map((t) => (
                <button key={t.key} type="button" className={`pr-tab${range === t.key ? ' is-active' : ''}`} onClick={() => setRange(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
            <label className="gl-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
              <input type="search" value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search niche, country, IP or visitor id" aria-label="Search guest searches" />
            </label>
          </div>

          {error ? (
            <div className="pr-card pr-error-card">
              <p>Unable to load guest searches. {error}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={load}>Retry</button>
            </div>
          ) : (
            <>
              <div className="pr-summary-grid">
                <div className="pr-summary-card pr-summary-card--sky">
                  <div className="pr-summary-label">Free Searches</div>
                  <div className="pr-summary-value">{num(summary?.searches)}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--violet">
                  <div className="pr-summary-label">Unique Visitors</div>
                  <div className="pr-summary-value">{num(summary?.visitors)}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--teal">
                  <div className="pr-summary-label">Sample Leads Shown</div>
                  <div className="pr-summary-value">{num(summary?.leadsShown)}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--coral">
                  <div className="pr-summary-label">Searches With Leads</div>
                  <div className="pr-summary-value">{num(summary?.searchesWithLeads)}</div>
                </div>
              </div>

              <div className="pr-card pr-recent-card">
                <div className="pr-card-head">
                  <h3>{total} free search{total === 1 ? '' : 'es'} found</h3>
                </div>

                {loading && !data ? (
                  <div className="pr-skel pr-skel-table" />
                ) : rows.length === 0 ? (
                  <div className="pr-empty">No guest searches found{q || range !== 'all' ? ' for these filters' : ' yet'}.</div>
                ) : (
                  <>
                    <div className="pr-table-wrap" style={loading ? { opacity: 0.6 } : undefined}>
                      <table className="pr-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Searched On</th>
                            <th>Business</th>
                            <th>Country</th>
                            <th>Visitor</th>
                            <th>Status</th>
                            <th>Leads Shown</th>
                            <th>Leads</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((r, i) => {
                            const open = openId === r.id;
                            return (
                              <Fragment key={r.id}>
                                <tr>
                                  <td className="pr-td-muted">{(page - 1) * PAGE_SIZE + i + 1}</td>
                                  <td className="pr-td-muted">{formatDateTime(r.createdAt)}</td>
                                  <td className="pr-td-strong">{r.query || '—'}</td>
                                  <td className="pr-td-muted">{r.countryName || '—'}</td>
                                  <td>
                                    <div className="gl-visitor">
                                      <code>{r.visitorId}</code>
                                      <span>{r.ip || 'IP unknown'}</span>
                                    </div>
                                  </td>
                                  <td>
                                    <span className={`pr-status-pill pr-status-${r.status}`}>
                                      <i className="pr-status-dot" />
                                      {STATUS_LABEL[r.status] || r.status}
                                    </span>
                                  </td>
                                  <td className="pr-td-num pr-td-strong">{r.leadsFound}</td>
                                  <td>
                                    <button type="button" className="gl-toggle" aria-expanded={open} disabled={r.leads.length === 0 && !r.error} onClick={() => setOpenId(open ? null : r.id)}>
                                      {r.leads.length ? 'View leads' : 'Details'}
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                    </button>
                                  </td>
                                </tr>
                                {open && (
                                  <tr className="gl-detail">
                                    <td colSpan={8}>
                                      <div className="gl-detail-inner">
                                        <div className="gl-meta">
                                          <span>Device: <strong>{describeDevice(r.userAgent)}</strong></span>
                                          <span>Page: <strong>{pagePath(r.pageUrl)}</strong></span>
                                          <span>Finished: <strong>{formatDateTime(r.completedAt)}</strong></span>
                                        </div>
                                        {r.error && <div className="gl-error">Error: {r.error}</div>}
                                        {r.leads.length === 0 ? (
                                          <div className="gl-none">No leads were shown for this search.</div>
                                        ) : (
                                          <div className="gl-leads">
                                            {r.leads.map((l, idx) => (
                                              <div className="gl-lead" key={`${r.id}-${idx}`}>
                                                <div><small>Business</small>{l.storeName || '—'}</div>
                                                <div><small>Phone</small>{l.phone || '—'}</div>
                                                <div><small>Email</small>{l.email || '—'}</div>
                                                <div>
                                                  <small>Website</small>
                                                  {l.website ? <a href={l.website} target="_blank" rel="noopener noreferrer">{l.website}</a> : '—'}
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {totalPages > 1 && (
                      <div className="sh-pagination">
                        <button type="button" className="btn btn-secondary btn-compact" disabled={page <= 1} onClick={() => setPage((p) => Math.max(p - 1, 1))}>Previous</button>
                        <span className="sh-page-info">Page {page} of {totalPages}</span>
                        <button type="button" className="btn btn-secondary btn-compact" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(p + 1, totalPages))}>Next</button>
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