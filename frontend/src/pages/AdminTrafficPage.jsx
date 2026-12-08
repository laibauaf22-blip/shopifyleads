import React, { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { useAuthUser } from '../utils/auth.js';
import { getTrafficOverview, getTrafficSessions, getTrafficSession } from '../utils/trafficApi.js';
import { pageMotionProps } from '../utils/pageTransition.js';
import './progressReport.css';
import './searchHistory.css';
import './guestLeads.css';
import './adminTraffic.css';

const PAGE_SIZE = 20;

const RANGE_TABS = [
  { key: 'day', label: 'Last 24 Hours' },
  { key: 'week', label: 'Last 7 Days' },
  { key: 'month', label: 'Last 30 Days' },
  { key: 'year', label: 'Last Year' },
  { key: 'all', label: 'All Time' },
];

const VISITOR_TABS = [
  { key: 'all', label: 'Everyone' },
  { key: 'user', label: 'Logged-in' },
  { key: 'guest', label: 'Guests' },
];

const FILLS = ['pr-fill-violet', 'pr-fill-sky', 'pr-fill-teal', 'pr-fill-coral'];

function fmtDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
}

function fmtDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function fmtTime(value) {
  const d = new Date(value);
  return isNaN(d) ? '' : d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
}

function fmtBucket(value, granularity) {
  const d = new Date(value);
  if (isNaN(d)) return '';
  return granularity === 'hour'
    ? d.toLocaleTimeString(undefined, { hour: 'numeric' })
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '—');
const sourceLabel = (source, medium) => (medium === 'none' ? 'Direct' : `${source} / ${medium}`);

function BarList({ title, rows, loading, emptyText = 'No data for this period.', unit = 'sessions' }) {
  const max = Math.max(1, ...(rows || []).map((r) => r.value));
  return (
    <div className="pr-card tt-card">
      <div className="pr-card-head"><h3>{title}</h3></div>
      {loading ? (
        <div className="pr-skel pr-skel-bars" />
      ) : !rows || rows.length === 0 ? (
        <div className="pr-empty">{emptyText}</div>
      ) : (
        <div className="pr-bar-list-scroll">
          {rows.map((r, i) => (
            <div className="pr-bar-row" key={`${r.label}-${i}`}>
              <div className="pr-bar-row-head">
                <span>{r.label}</span>
                <span>{r.value.toLocaleString()} <small className="pr-td-muted">{unit}</small></span>
              </div>
              <div className="pr-bar-track">
                <div className={`pr-bar-fill ${FILLS[i % FILLS.length]}`} style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const TYPE_META = {
  page: { label: 'Page', cls: 'page' },
  click: { label: 'Click', cls: 'click' },
  search: { label: 'Search', cls: 'search' },
  export: { label: 'Export', cls: 'export' },
};

function SessionDetail({ id }) {
  const [state, setState] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    let alive = true;
    getTrafficSession(id)
      .then((data) => alive && setState({ loading: false, data, error: null }))
      .catch((err) => alive && setState({ loading: false, data: null, error: err?.response?.data?.error || err.message }));
    return () => { alive = false; };
  }, [id]);

  if (state.loading) return <div className="gl-none">Loading visit details…</div>;
  if (state.error) return <div className="gl-error">Could not load details: {state.error}</div>;

  const { session: s, timeline } = state.data;
  return (
    <div className="gl-detail-inner">
      <div className="gl-meta">
        <span>Visitor: <strong>{s.user ? s.user.email : `Guest ${s.visitorId.slice(0, 8)}`}</strong></span>
        <span>Visit #: <strong>{s.visitorSessions}</strong> from this browser</span>
        <span>Source: <strong>{sourceLabel(s.source, s.medium)}</strong></span>
        {s.campaign && <span>Campaign: <strong>{s.campaign}</strong></span>}
        <span>Country: <strong>{s.countryName || 'Unknown'}</strong></span>
        <span>Device: <strong>{cap(s.device)} · {s.browser || '—'} · {s.os || '—'}</strong></span>
        <span>Time on site: <strong>{fmtDuration(s.durationSec)}</strong></span>
        <span>Pages: <strong>{s.pageCount}</strong> · Clicks: <strong>{s.eventCount}</strong></span>
      </div>
      {s.referrer && <div className="gl-meta"><span>Referrer: <strong className="tt-break">{s.referrer}</strong></span></div>}

      {timeline.length === 0 ? (
        <div className="gl-none">No activity recorded for this visit.</div>
      ) : (
        <ol className="tt-timeline">
          {timeline.map((t, i) => {
            const meta = TYPE_META[t.type] || { label: cap(t.type), cls: 'page' };
            return (
              <li key={i} className={`tt-step tt-step--${meta.cls}`}>
                <span className="tt-time">{fmtTime(t.at)}</span>
                <span className="tt-dot" />
                <div className="tt-body">
                  <span className="tt-tag">{meta.label}</span>
                  <strong className="tt-title">{t.title}</strong>
                  {t.type === 'page' && <span className="tt-meta">stayed {fmtDuration(t.durationSec)}</span>}
                  {t.type !== 'page' && t.detail && <span className="tt-meta">{t.detail}</span>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/**
 * Admin-only page (/admin/traffic): where visitors come from, which country,
 * device, which pages they open and for how long, and a step-by-step timeline of
 * what each visitor did. Data: services/trafficService.js (written by
 * utils/trafficTracker.js) read via controllers/trafficAdminController.js.
 */
export default function AdminTrafficPage() {
  const authUser = useAuthUser();
  const [range, setRange] = useState('week');
  const [visitor, setVisitor] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const [overview, setOverview] = useState(null);
  const [ovLoading, setOvLoading] = useState(true);
  const [ovError, setOvError] = useState(null);

  const [list, setList] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);

  const [accessDenied, setAccessDenied] = useState(false);
  const [openId, setOpenId] = useState(null);
  const ovReq = useRef(0);
  const listReq = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQ(searchText.trim()), 350);
    return () => clearTimeout(t);
  }, [searchText]);
  useEffect(() => { setPage(1); setOpenId(null); }, [range, visitor, q]);

  const handleErr = (err, setter, fallback) => {
    const status = err?.response?.status;
    if (status === 401 || status === 403) setAccessDenied(true);
    else setter(err?.response?.data?.error || err.message || fallback);
  };

  const loadOverview = useCallback(async () => {
    const id = ++ovReq.current;
    setOvLoading(true);
    try {
      const data = await getTrafficOverview(range);
      if (id !== ovReq.current) return;
      setOverview(data);
      setOvError(null);
    } catch (err) {
      if (id === ovReq.current) handleErr(err, setOvError, 'Unable to load traffic.');
    } finally {
      if (id === ovReq.current) setOvLoading(false);
    }
  }, [range]);

  const loadList = useCallback(async () => {
    const id = ++listReq.current;
    setListLoading(true);
    try {
      const data = await getTrafficSessions({ range, q, visitor, page, limit: PAGE_SIZE });
      if (id !== listReq.current) return;
      setList(data);
      setListError(null);
    } catch (err) {
      if (id === listReq.current) handleErr(err, setListError, 'Unable to load visits.');
    } finally {
      if (id === listReq.current) setListLoading(false);
    }
  }, [range, q, visitor, page]);

  useEffect(() => { loadOverview(); }, [loadOverview]);
  useEffect(() => { loadList(); }, [loadList]);

  if (!authUser) return <Navigate to="/login" replace />;
  if (!authUser.isAdmin || accessDenied) return <Navigate to="/" replace />;

  const t = overview?.totals;
  const firstLoad = ovLoading && !overview;
  const num = (v) => (firstLoad ? <span className="pr-skel pr-skel-num" /> : (v ?? 0).toLocaleString());

  const trend = (overview?.trend || []).map((r) => ({
    label: fmtBucket(r.bucket, overview.granularity),
    Visitors: r.visitors,
    Sessions: r.sessions,
    'Page views': r.pageviews,
  }));

  const rows = list?.sessions || [];
  const totalPages = list?.totalPages || 1;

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
              <h1>Traffic &amp; Visitors</h1>
              <p>Where visitors come from, their country and device, which pages they open, how long they stay and what they do.</p>
            </div>
            <div className="pr-page-head-right">
              <span className="pr-live-pill">
                <i className="pr-live-dot" />
                {t ? t.liveNow : 0} online now
              </span>
            </div>
          </div>

          <div className="gl-toolbar">
            <div className="pr-tabs pr-tabs--pill">
              {RANGE_TABS.map((r) => (
                <button key={r.key} type="button" className={`pr-tab${range === r.key ? ' is-active' : ''}`} onClick={() => setRange(r.key)}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {ovError ? (
            <div className="pr-card pr-error-card">
              <p>Unable to load traffic. {ovError}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={loadOverview}>Retry</button>
            </div>
          ) : (
            <>
              <div className="pr-summary-grid">
                <div className="pr-summary-card pr-summary-card--violet">
                  <div className="pr-summary-label">Visitors</div>
                  <div className="pr-summary-value">{num(t?.visitors)}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--sky">
                  <div className="pr-summary-label">Visits (Sessions)</div>
                  <div className="pr-summary-value">{num(t?.sessions)}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--teal">
                  <div className="pr-summary-label">Page Views</div>
                  <div className="pr-summary-value">{num(t?.pageviews)}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--coral">
                  <div className="pr-summary-label">Avg. Time on Site</div>
                  <div className="pr-summary-value">{firstLoad ? <span className="pr-skel pr-skel-num" /> : fmtDuration(t?.avgSessionSec)}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--violet">
                  <div className="pr-summary-label">Bounce Rate</div>
                  <div className="pr-summary-value">{firstLoad ? <span className="pr-skel pr-skel-num" /> : `${t?.bounceRate ?? 0}%`}</div>
                </div>
                <div className="pr-summary-card pr-summary-card--sky">
                  <div className="pr-summary-label">Logged-in Visits</div>
                  <div className="pr-summary-value">{num(t?.loggedInSessions)}</div>
                </div>
              </div>

              <div className="pr-card tt-card">
                <div className="pr-card-head"><h3>Traffic over time</h3></div>
                {firstLoad ? (
                  <div className="pr-skel pr-skel-chart" />
                ) : trend.length === 0 ? (
                  <div className="pr-empty">No visits recorded for this period yet.</div>
                ) : (
                  <div style={{ width: '100%', height: 260 }}>
                    <ResponsiveContainer>
                      <LineChart data={trend} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(21,15,46,0.08)" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="Visitors" stroke="#6d4aff" strokeWidth={2.4} dot={false} />
                        <Line type="monotone" dataKey="Sessions" stroke="#4fa8ff" strokeWidth={2.4} dot={false} />
                        <Line type="monotone" dataKey="Page views" stroke="#ff8a4c" strokeWidth={2.4} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="tt-grid">
                <BarList
                  title="Traffic sources"
                  loading={firstLoad}
                  rows={(overview?.sources || []).map((r) => ({ label: sourceLabel(r.source, r.medium), value: r.sessions }))}
                />
                <BarList
                  title="Countries"
                  loading={firstLoad}
                  rows={(overview?.countries || []).map((r) => ({ label: r.label, value: r.sessions }))}
                />
              </div>

              <div className="tt-grid tt-grid--3">
                <BarList title="Devices" loading={firstLoad} rows={(overview?.devices || []).map((r) => ({ label: cap(r.label), value: r.sessions }))} />
                <BarList title="Browsers" loading={firstLoad} rows={(overview?.browsers || []).map((r) => ({ label: r.label, value: r.sessions }))} />
                <BarList title="Operating systems" loading={firstLoad} rows={(overview?.oses || []).map((r) => ({ label: r.label, value: r.sessions }))} />
              </div>

              <div className="tt-grid">
                <div className="pr-card tt-card">
                  <div className="pr-card-head"><h3>Top pages</h3></div>
                  {firstLoad ? <div className="pr-skel pr-skel-table" /> : (overview?.topPages || []).length === 0 ? (
                    <div className="pr-empty">No page views yet.</div>
                  ) : (
                    <div className="pr-table-wrap">
                      <table className="pr-table">
                        <thead><tr><th>Page</th><th>Views</th><th>Visits</th><th>Avg. time</th></tr></thead>
                        <tbody>
                          {overview.topPages.map((p) => (
                            <tr key={p.path}>
                              <td className="pr-td-strong tt-break">{p.path}</td>
                              <td className="pr-td-num">{p.views}</td>
                              <td className="pr-td-num">{p.sessions}</td>
                              <td className="pr-td-muted">{p.avgSec ? fmtDuration(p.avgSec) : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="pr-card tt-card">
                  <div className="pr-card-head"><h3>Landing pages</h3></div>
                  {firstLoad ? <div className="pr-skel pr-skel-table" /> : (overview?.landingPages || []).length === 0 ? (
                    <div className="pr-empty">No visits yet.</div>
                  ) : (
                    <div className="pr-table-wrap">
                      <table className="pr-table">
                        <thead><tr><th>First page</th><th>Visits</th><th>Bounce</th></tr></thead>
                        <tbody>
                          {overview.landingPages.map((p) => (
                            <tr key={p.path}>
                              <td className="pr-td-strong tt-break">{p.path}</td>
                              <td className="pr-td-num">{p.sessions}</td>
                              <td className="pr-td-muted">{p.bounceRate}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <BarList
                title="Most clicked buttons & links"
                loading={firstLoad}
                unit="clicks"
                emptyText="No clicks recorded yet."
                rows={(overview?.topClicks || []).map((r) => ({ label: r.label, value: r.clicks }))}
              />
            </>
          )}

          <div className="gl-toolbar" style={{ marginTop: 8 }}>
            <div className="pr-tabs pr-tabs--pill">
              {VISITOR_TABS.map((v) => (
                <button key={v.key} type="button" className={`pr-tab${visitor === v.key ? ' is-active' : ''}`} onClick={() => setVisitor(v.key)}>
                  {v.label}
                </button>
              ))}
            </div>
            <label className="gl-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
              <input type="search" value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search email, country, source, page or visitor id" aria-label="Search visits" />
            </label>
          </div>

          {listError ? (
            <div className="pr-card pr-error-card">
              <p>Unable to load visits. {listError}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={loadList}>Retry</button>
            </div>
          ) : (
            <div className="pr-card pr-recent-card">
              <div className="pr-card-head">
                <h3>{list ? list.total.toLocaleString() : 0} visit{list?.total === 1 ? '' : 's'} — click one to see everything that visitor did</h3>
              </div>
              {listLoading && !list ? (
                <div className="pr-skel pr-skel-table" />
              ) : rows.length === 0 ? (
                <div className="pr-empty">No visits found{q || visitor !== 'all' ? ' for these filters' : ' yet — they appear as soon as someone opens the site'}.</div>
              ) : (
                <>
                  <div className="pr-table-wrap" style={listLoading ? { opacity: 0.6 } : undefined}>
                    <table className="pr-table">
                      <thead>
                        <tr>
                          <th>Started</th>
                          <th>Visitor</th>
                          <th>Country</th>
                          <th>Source</th>
                          <th>Device</th>
                          <th>First page</th>
                          <th>Pages</th>
                          <th>Time</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const open = openId === r.id;
                          return (
                            <Fragment key={r.id}>
                              <tr>
                                <td className="pr-td-muted">{fmtDateTime(r.startedAt)}</td>
                                <td>
                                  {r.userId ? (
                                    <Link to={`/admin/users/${r.userId}`} className="pr-td-strong">{r.userEmail || `User #${r.userId}`}</Link>
                                  ) : (
                                    <span className="gl-visitor"><code>Guest {r.visitorId.slice(0, 8)}</code></span>
                                  )}
                                </td>
                                <td className="pr-td-muted">{r.countryName || 'Unknown'}</td>
                                <td className="pr-td-muted">{sourceLabel(r.source, r.medium)}</td>
                                <td className="pr-td-muted">{cap(r.device)} · {r.browser || '—'}</td>
                                <td className="pr-td-muted tt-break">{r.landingPath}</td>
                                <td className="pr-td-num pr-td-strong">{r.pageCount}</td>
                                <td className="pr-td-muted">{fmtDuration(r.durationSec)}</td>
                                <td>
                                  <button type="button" className="gl-toggle" aria-expanded={open} onClick={() => setOpenId(open ? null : r.id)}>
                                    Activity
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                  </button>
                                </td>
                              </tr>
                              {open && (
                                <tr className="gl-detail">
                                  <td colSpan={9}><SessionDetail id={r.id} /></td>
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
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}