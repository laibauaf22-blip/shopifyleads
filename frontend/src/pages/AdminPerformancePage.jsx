import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { useAuthUser } from '../utils/auth.js';
import { getAdminPerformance, downloadAdminPerformance } from '../api';
import PerformanceStatusBadge from '../components/analytics/PerformanceStatusBadge.jsx';
import {
  PRESETS,
  displayName,
  fmtNum,
  fmtPct,
  formatDay,
  formatRange,
  presetRange,
  todayPkt,
} from '../utils/performanceDates.js';
import { pageMotionProps } from '../utils/pageTransition.js';
// Reuses the existing "pr-*" cards / tabs / tables, then adds the few
// page-specific classes in adminPerformance.css.
import './progressReport.css';
import './adminPerformance.css';

/* ------------------------------------------------------------------ *
 * Small presentational pieces
 * ------------------------------------------------------------------ */
const CARD_ICONS = {
  system: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  useful: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  meetings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  success: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  ),
};

function KpiCard({ color, icon, label, value, sub, loading }) {
  return (
    <div className={`pr-summary-card pr-summary-card--${color}`}>
      <span className={`pr-summary-icon pr-summary-icon--${color}`}>{CARD_ICONS[icon]}</span>
      <div className="pr-summary-label">{label}</div>
      <div className="pr-summary-value">{loading ? <span className="pr-skel pr-skel-num" /> : value}</div>
      {!loading && sub && <div className="ap-kpi-sub">{sub}</div>}
    </div>
  );
}

function RateCell({ value, warn }) {
  if (value === null || value === undefined) return <span className="pr-td-muted">—</span>;
  const width = Math.min(value, 100);
  return (
    <div className="ap-rate">
      <span className={warn ? 'ap-rate-warn' : undefined}>{value}%</span>
      <div className="ap-rate-track" aria-hidden="true">
        <div className="ap-rate-fill" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

const SERIES_COLORS = { systemLeads: '#4fa8ff', usefulLeads: '#17b890', meetings: '#6d4aff' };
const SERIES_LABELS = { systemLeads: 'System leads', usefulLeads: 'Useful leads', meetings: 'Meetings' };
const tooltipStyle = { borderRadius: 12, border: '1px solid #ece9f7', boxShadow: '0 8px 24px rgba(21,15,46,0.12)' };

/* ------------------------------------------------------------------ *
 * Page
 * ------------------------------------------------------------------ */
export default function AdminPerformancePage() {
  const user = useAuthUser();
  const today = useMemo(() => todayPkt(), []);

  // ---- report filters ----
  const [preset, setPreset] = useState('week');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [customRange, setCustomRange] = useState(null);
  const [customError, setCustomError] = useState(null);

  const range = useMemo(
    () => (preset === 'custom' ? customRange : presetRange(preset, today)),
    [preset, customRange, today]
  );

  // ---- report data ----
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(null);
  const [exporting, setExporting] = useState(false);

  const loadReport = useCallback(async () => {
    if (!range) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getAdminPerformance(range.from, range.to);
      setReport(data);
      setError(null);
      setAccessDenied(false);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) setAccessDenied(true);
      else setError(err?.response?.data?.error || err.message || 'Unable to load team performance.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function applyCustomRange() {
    setCustomError(null);
    if (!customFrom || !customTo) return setCustomError('Please select both dates.');
    if (customFrom > customTo) return setCustomError('Start date must be before the end date.');
    if (customTo > today) return setCustomError('End date cannot be in the future.');
    setCustomRange({ from: customFrom, to: customTo });
  }

  async function handleExport() {
    if (!range) return;
    setExporting(true);
    try {
      await downloadAdminPerformance(range.from, range.to);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Export failed.');
    } finally {
      setExporting(false);
    }
  }

  /* ---- guards (same pattern as AdminDashboardPage) ---- */
  if (!user) return <Navigate to="/login" replace />;
  if (accessDenied) return <Navigate to="/" replace />;

  const rows = report?.rows || [];
  const totals = report?.totals;
  const daily = report?.daily || [];
  const hasAnyEntry = (totals?.usefulLeads || 0) > 0 || (totals?.meetings || 0) > 0;

  const barData = rows.map((r) => ({
    name: displayName(r),
    systemLeads: r.systemLeads,
    usefulLeads: r.usefulLeads,
    meetings: r.meetings,
  }));
  const trendData = daily.map((d) => ({ ...d, label: formatDay(d.date) }));
  const rangeLabel = formatRange(range);

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <h1>Team Performance</h1>
              <p>
                System leads + the useful leads and meetings you enter — see how much of each member's work paid off.
              </p>
            </div>
            <div className="pr-page-head-right">
              <Link to="/admin" className="btn btn-secondary btn-compact">
                Admin
              </Link>
              <Link to="/admin/analytics" className="btn btn-primary btn-compact">
                Enter useful leads / meetings
              </Link>
            </div>
          </div>

          {/* ---- range picker ---- */}
          <div className="ap-toolbar">
            <div className="pr-tabs pr-tabs--pill">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`pr-tab${preset === p.key ? ' is-active' : ''}`}
                  onClick={() => setPreset(p.key)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <span className="ap-range-label">{rangeLabel}</span>
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={handleExport}
              disabled={!range || exporting}
            >
              {exporting ? 'Preparing…' : 'Download Excel'}
            </button>
          </div>

          {preset === 'custom' && (
            <div className="pr-card pr-custom-range">
              <div className="pr-custom-range-fields">
                <label>
                  Start date
                  <input type="date" max={today} value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
                </label>
                <label>
                  End date
                  <input type="date" max={today} value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
                </label>
                <button type="button" className="btn btn-primary btn-compact" onClick={applyCustomRange}>
                  Apply
                </button>
              </div>
              {customError && <p className="pr-custom-range-error">{customError}</p>}
              {!customError && !customRange && (
                <p className="pr-custom-range-hint">Select any date range, then press "Apply".</p>
              )}
            </div>
          )}

          {error ? (
            <div className="pr-card pr-error-card">
              <p>{error}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={loadReport}>
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* ---- KPI cards ---- */}
              <div className="pr-summary-grid">
                <KpiCard
                  color="sky"
                  icon="system"
                  label="Total Leads (system)"
                  value={fmtNum(totals?.systemLeads)}
                  sub="Counted automatically"
                  loading={loading}
                />
                <KpiCard
                  color="teal"
                  icon="useful"
                  label="Useful Leads"
                  value={fmtNum(totals?.usefulLeads)}
                  sub={`${fmtPct(totals?.usefulRate)} of all leads`}
                  loading={loading}
                />
                <KpiCard
                  color="violet"
                  icon="meetings"
                  label="Meetings"
                  value={fmtNum(totals?.meetings)}
                  sub={`${fmtPct(totals?.meetingRate)} of useful leads`}
                  loading={loading}
                />
                <KpiCard
                  color="coral"
                  icon="success"
                  label="Overall Success"
                  value={fmtPct(totals?.successRate)}
                  sub="Meetings ÷ all leads"
                  loading={loading}
                />
              </div>

              {!loading && totals && totals.systemLeads > 0 && !hasAnyEntry && (
                <div className="pr-card ap-hint">
                  No useful leads / meetings have been entered for this range yet. Add them from the{' '}
                  <Link to="/admin/analytics">Analytics</Link> page — percentages will appear automatically.
                </div>
              )}

              {/* ---- charts ---- */}
              <div className="pr-grid-2">
                <div className="pr-card">
                  <div className="pr-card-head">
                    <h3>Team comparison</h3>
                  </div>
                  {loading ? (
                    <div className="pr-skel pr-skel-chart" />
                  ) : barData.length === 0 ? (
                    <div className="pr-empty">No data for this period.</div>
                  ) : (
                    <div className="ap-chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={barData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ece9f7" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(109,74,255,0.06)' }} />
                          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                          {Object.keys(SERIES_COLORS).map((k) => (
                            <Bar
                              key={k}
                              dataKey={k}
                              name={SERIES_LABELS[k]}
                              fill={SERIES_COLORS[k]}
                              radius={[6, 6, 0, 0]}
                              maxBarSize={36}
                            />
                          ))}
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="pr-card">
                  <div className="pr-card-head">
                    <h3>Progress over time</h3>
                  </div>
                  {loading ? (
                    <div className="pr-skel pr-skel-chart" />
                  ) : trendData.length === 0 ? (
                    <div className="pr-empty">No data for this period.</div>
                  ) : (
                    <div className="ap-chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trendData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ece9f7" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 12 }}
                            tickLine={false}
                            axisLine={false}
                            minTickGap={16}
                          />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                          {Object.keys(SERIES_COLORS).map((k) => (
                            <Line
                              key={k}
                              type="monotone"
                              dataKey={k}
                              name={SERIES_LABELS[k]}
                              stroke={SERIES_COLORS[k]}
                              strokeWidth={2.5}
                              dot={trendData.length <= 31 ? { r: 3 } : false}
                              activeDot={{ r: 5 }}
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* ---- per-member table ---- */}
              <div className="pr-card">
                <div className="pr-card-head">
                  <h3>Member performance <span className="ap-card-hint">· click a name for the full breakdown</span></h3>
                </div>
                {loading ? (
                  <div className="pr-skel pr-skel-table" />
                ) : rows.length === 0 ? (
                  <div className="pr-empty">No leads or entries for this period.</div>
                ) : (
                  <div className="pr-table-wrap">
                    <table className="pr-table">
                      <thead>
                        <tr>
                          <th>Member</th>
                          <th>System Leads</th>
                          <th>Useful</th>
                          <th>Useful %</th>
                          <th>Meetings</th>
                          <th>Meeting % (of useful)</th>
                          <th>Success % (of all leads)</th>
                          <th>Rank</th>
                          <th>Vs team average</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.userId}>
                            <td>
                              <Link
                                to={`/admin/performance/${r.userId}?from=${report.from}&to=${report.to}&preset=${preset}`}
                                className="ap-user-link"
                                title="View this member's performance"
                              >
                                <span className="pr-td-strong">{displayName(r)}</span>
                                <span className="pr-td-muted"> · {r.email}</span>
                              </Link>
                            </td>
                            <td className="pr-td-num">{fmtNum(r.systemLeads)}</td>
                            <td className="pr-td-num">{fmtNum(r.usefulLeads)}</td>
                            <td>
                              <RateCell value={r.usefulRate} warn={r.usefulLeads > r.systemLeads} />
                            </td>
                            <td className="pr-td-num">{fmtNum(r.meetings)}</td>
                            <td>
                              <RateCell value={r.meetingRate} warn={r.meetings > r.usefulLeads} />
                            </td>
                            <td>
                              <RateCell value={r.successRate} warn={r.meetings > r.systemLeads} />
                            </td>
                            <td className="pr-td-num">{r.rank ? `#${r.rank}` : '—'}</td>
                            <td>
                              <PerformanceStatusBadge status={r.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      {totals && (
                        <tfoot>
                          <tr className="ap-total-row">
                            <td>Total</td>
                            <td>{fmtNum(totals.systemLeads)}</td>
                            <td>{fmtNum(totals.usefulLeads)}</td>
                            <td>{fmtPct(totals.usefulRate)}</td>
                            <td>{fmtNum(totals.meetings)}</td>
                            <td>{fmtPct(totals.meetingRate)}</td>
                            <td>{fmtPct(totals.successRate)}</td>
                            <td />
                            <td />
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                )}
                <p className="ap-footnote">
                  Useful % = useful ÷ system leads · Meeting % = meetings ÷ useful leads · Success % = meetings ÷ system
                  leads. A ⚠ colour means the typed number is larger than the number it is measured against — worth
                  double-checking.
                </p>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}