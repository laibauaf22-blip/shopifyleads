import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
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
import PerformanceStatusBadge from '../components/analytics/PerformanceStatusBadge.jsx';
import { useAuthUser } from '../utils/auth.js';
import { getAdminMemberPerformance } from '../api';
import {
  PRESETS,
  displayName,
  fmtNum,
  fmtPct,
  formatDay,
  formatRange,
  isValidDay,
  mondayOf,
  presetRange,
  todayPkt,
} from '../utils/performanceDates.js';
import { pageMotionProps } from '../utils/pageTransition.js';
import './progressReport.css';
import './adminPerformance.css';

const SERIES_COLORS = { systemLeads: '#4fa8ff', usefulLeads: '#17b890', meetings: '#6d4aff' };
const SERIES_LABELS = { systemLeads: 'System leads', usefulLeads: 'Useful leads', meetings: 'Meetings' };
const tooltipStyle = { borderRadius: 12, border: '1px solid #ece9f7', boxShadow: '0 8px 24px rgba(21,15,46,0.12)' };

// "▲ 12% vs previous period" style line for count metrics.
function countDelta(curr, prev) {
  if (!prev) return curr > 0 ? { text: 'New activity vs previous period', tone: 'up' } : null;
  const change = Math.round(((curr - prev) / prev) * 100);
  if (change === 0) return { text: 'Same as previous period', tone: 'flat' };
  return { text: `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}% vs previous period`, tone: change > 0 ? 'up' : 'down' };
}

// Same idea for percentages, but as percentage-point difference.
function rateDelta(curr, prev) {
  if (curr === null || curr === undefined || prev === null || prev === undefined) return null;
  const diff = Math.round((curr - prev) * 10) / 10;
  if (diff === 0) return { text: 'Same as previous period', tone: 'flat' };
  return { text: `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)} pts vs previous period`, tone: diff > 0 ? 'up' : 'down' };
}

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

function KpiCard({ color, icon, label, value, sub, delta, loading }) {
  return (
    <div className={`pr-summary-card pr-summary-card--${color}`}>
      <span className={`pr-summary-icon pr-summary-icon--${color}`}>{CARD_ICONS[icon]}</span>
      <div className="pr-summary-label">{label}</div>
      <div className="pr-summary-value">{loading ? <span className="pr-skel pr-skel-num" /> : value}</div>
      {!loading && sub && <div className="ap-kpi-sub">{sub}</div>}
      {!loading && delta && <div className={`ap-delta ap-delta--${delta.tone}`}>{delta.text}</div>}
    </div>
  );
}

// Groups the daily rows into Monday-based weeks (used for the week-by-week
// table whenever the selected range is longer than a week).
function groupByWeek(daily) {
  const weeks = new Map();
  for (const d of daily) {
    const key = mondayOf(d.date);
    const w = weeks.get(key) || { weekStart: key, systemLeads: 0, usefulLeads: 0, meetings: 0, activeDays: 0 };
    w.systemLeads += d.systemLeads;
    w.usefulLeads += d.usefulLeads;
    w.meetings += d.meetings;
    if (d.systemLeads > 0) w.activeDays += 1;
    weeks.set(key, w);
  }
  const pct = (n, den) => (den > 0 ? Math.round((n / den) * 1000) / 10 : null);
  return [...weeks.values()].map((w) => ({
    ...w,
    usefulRate: pct(w.usefulLeads, w.systemLeads),
    meetingRate: pct(w.meetings, w.usefulLeads),
    successRate: pct(w.meetings, w.systemLeads),
  }));
}

function verdictText(data) {
  const { member, team } = data;
  if (member.status === 'no_data') {
    return member.systemLeads > 0
      ? 'No useful-lead / meeting numbers have been entered for this member in this period, so a performance rating is not possible yet.'
      : 'This member has no leads or entries in this period.';
  }
  const parts = [
    `Overall success rate is ${fmtPct(member.successRate)} against a team average of ${fmtPct(team.successRate)}.`,
  ];
  if (member.rank && team.rankedCount > 1) parts.push(`Ranked #${member.rank} of ${team.rankedCount} members with data.`);
  return parts.join(' ');
}

export default function AdminMemberPerformancePage() {
  const user = useAuthUser();
  const { userId } = useParams();
  const [searchParams] = useSearchParams();
  const today = useMemo(() => todayPkt(), []);

  // The team page links here with ?from=&to=&preset= so the same period carries over.
  const initial = useMemo(() => {
    const presetParam = searchParams.get('preset');
    if (presetParam && presetParam !== 'custom' && PRESETS.some((p) => p.key === presetParam)) {
      return { preset: presetParam, custom: null };
    }
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    if (isValidDay(from) && isValidDay(to) && from <= to) return { preset: 'custom', custom: { from, to } };
    return { preset: 'week', custom: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [preset, setPreset] = useState(initial.preset);
  const [customFrom, setCustomFrom] = useState(initial.custom?.from || '');
  const [customTo, setCustomTo] = useState(initial.custom?.to || '');
  const [customRange, setCustomRange] = useState(initial.custom);
  const [customError, setCustomError] = useState(null);

  const range = useMemo(
    () => (preset === 'custom' ? customRange : presetRange(preset, today)),
    [preset, customRange, today]
  );

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!range) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await getAdminMemberPerformance(userId, range.from, range.to);
      setData(res);
      setError(null);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) setAccessDenied(true);
      else if (status === 404) setNotFound(true);
      else setError(err?.response?.data?.error || err.message || 'Unable to load member performance.');
    } finally {
      setLoading(false);
    }
  }, [userId, range]);

  useEffect(() => {
    load();
  }, [load]);

  function applyCustomRange() {
    setCustomError(null);
    if (!customFrom || !customTo) return setCustomError('Please select both dates.');
    if (customFrom > customTo) return setCustomError('Start date must be before the end date.');
    if (customTo > today) return setCustomError('End date cannot be in the future.');
    setCustomRange({ from: customFrom, to: customTo });
  }

  if (!user) return <Navigate to="/login" replace />;
  if (accessDenied) return <Navigate to="/" replace />;
  if (notFound) return <Navigate to="/admin/performance" replace />;

  const member = data?.member;
  const previous = data?.previous;
  const team = data?.team;
  const daily = data?.daily || [];
  const trendData = daily.map((d) => ({ ...d, label: formatDay(d.date) }));
  const weeks = daily.length > 7 ? groupByWeek(daily) : [];
  const hasEntries = (member?.usefulLeads || 0) > 0 || (member?.meetings || 0) > 0;

  const compareData = member
    ? [
        { metric: 'Useful %', member: member.usefulRate ?? 0, team: team.usefulRate ?? 0 },
        { metric: 'Meeting %', member: member.meetingRate ?? 0, team: team.meetingRate ?? 0 },
        { metric: 'Success %', member: member.successRate ?? 0, team: team.successRate ?? 0 },
      ]
    : [];

  const name = data?.user ? displayName(data.user) : 'Member';

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <h1>{name}</h1>
              <p>{data?.user?.email ? `${data.user.email} · individual performance` : 'Individual performance'}</p>
            </div>
            <div className="pr-page-head-right">
              <Link to="/admin/performance" className="btn btn-secondary btn-compact">
                Team Performance
              </Link>
              <Link to={`/admin/users/${userId}`} className="btn btn-secondary btn-compact">
                Search history
              </Link>
            </div>
          </div>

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
            <span className="ap-range-label">{formatRange(range)}</span>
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
              <button type="button" className="btn btn-secondary btn-compact" onClick={load}>
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* ---- verdict ---- */}
              {!loading && member && (
                <div className="pr-card ap-verdict">
                  <PerformanceStatusBadge status={member.status} large />
                  <p>{verdictText(data)}</p>
                </div>
              )}

              {/* ---- KPI cards (with change vs previous period) ---- */}
              <div className="pr-summary-grid">
                <KpiCard
                  color="sky"
                  icon="system"
                  label="Total Leads (system)"
                  value={fmtNum(member?.systemLeads)}
                  sub={data ? `${fmtNum(data.stats.avgLeadsPerActiveDay)} per active day` : null}
                  delta={member && previous ? countDelta(member.systemLeads, previous.systemLeads) : null}
                  loading={loading}
                />
                <KpiCard
                  color="teal"
                  icon="useful"
                  label="Useful Leads"
                  value={fmtNum(member?.usefulLeads)}
                  sub={`${fmtPct(member?.usefulRate)} of all leads`}
                  delta={member && previous ? countDelta(member.usefulLeads, previous.usefulLeads) : null}
                  loading={loading}
                />
                <KpiCard
                  color="violet"
                  icon="meetings"
                  label="Meetings"
                  value={fmtNum(member?.meetings)}
                  sub={`${fmtPct(member?.meetingRate)} of useful leads`}
                  delta={member && previous ? countDelta(member.meetings, previous.meetings) : null}
                  loading={loading}
                />
                <KpiCard
                  color="coral"
                  icon="success"
                  label="Overall Success"
                  value={fmtPct(member?.successRate)}
                  sub={member?.rank && team ? `Rank #${member.rank} of ${team.rankedCount}` : 'Meetings ÷ all leads'}
                  delta={member && previous ? rateDelta(member.successRate, previous.successRate) : null}
                  loading={loading}
                />
              </div>

              {!loading && member && member.systemLeads > 0 && !hasEntries && (
                <div className="pr-card ap-hint">
                  Nothing entered for {name} in this period yet. Add useful leads / meetings from the{' '}
                  <Link to="/admin/analytics">Analytics</Link> page and the percentages will appear here.
                </div>
              )}

              {/* ---- charts ---- */}
              <div className="pr-grid-2">
                <div className="pr-card">
                  <div className="pr-card-head">
                    <h3>Daily progress</h3>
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
                          <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={16} />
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

                <div className="pr-card">
                  <div className="pr-card-head">
                    <h3>{member ? `${name} vs team average` : 'Vs team average'}</h3>
                  </div>
                  {loading ? (
                    <div className="pr-skel pr-skel-chart" />
                  ) : !hasEntries ? (
                    <div className="pr-empty">Enter useful leads / meetings to compare with the team.</div>
                  ) : (
                    <div className="ap-chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={compareData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ece9f7" vertical={false} />
                          <XAxis dataKey="metric" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} unit="%" />
                          <Tooltip
                            contentStyle={tooltipStyle}
                            cursor={{ fill: 'rgba(109,74,255,0.06)' }}
                            formatter={(v) => `${v}%`}
                          />
                          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                          <Bar dataKey="member" name={name} fill="#6d4aff" radius={[6, 6, 0, 0]} maxBarSize={44} />
                          <Bar dataKey="team" name="Team average" fill="#b9a6ff" radius={[6, 6, 0, 0]} maxBarSize={44} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* ---- activity stats ---- */}
              <div className="pr-card">
                <div className="pr-card-head">
                  <h3>Activity</h3>
                </div>
                {loading || !data ? (
                  <div className="pr-skel pr-skel-bars" />
                ) : (
                  <div className="ap-stat-grid">
                    <div className="ap-stat">
                      <span className="ap-stat-value">
                        {data.stats.activeDays}
                        <small> / {data.stats.totalDays}</small>
                      </span>
                      <span className="ap-stat-label">Active days</span>
                    </div>
                    <div className="ap-stat">
                      <span className="ap-stat-value">{fmtNum(data.stats.searches)}</span>
                      <span className="ap-stat-label">Searches run</span>
                    </div>
                    <div className="ap-stat">
                      <span className="ap-stat-value">{fmtNum(data.stats.avgLeadsPerActiveDay)}</span>
                      <span className="ap-stat-label">Avg leads / active day</span>
                    </div>
                    <div className="ap-stat">
                      <span className="ap-stat-value">
                        {data.stats.bestDay ? fmtNum(data.stats.bestDay.systemLeads) : '—'}
                      </span>
                      <span className="ap-stat-label">
                        Best day{data.stats.bestDay ? ` (${formatDay(data.stats.bestDay.date)})` : ''}
                      </span>
                    </div>
                    <div className="ap-stat">
                      <span className="ap-stat-value">{fmtNum(team.avgLeadsPerMember)}</span>
                      <span className="ap-stat-label">Team avg leads / member</span>
                    </div>
                  </div>
                )}
              </div>

              {/* ---- week by week ---- */}
              {!loading && weeks.length > 0 && (
                <div className="pr-card">
                  <div className="pr-card-head">
                    <h3>Week by week</h3>
                  </div>
                  <div className="pr-table-wrap">
                    <table className="pr-table">
                      <thead>
                        <tr>
                          <th>Week of</th>
                          <th>Active days</th>
                          <th>System Leads</th>
                          <th>Useful</th>
                          <th>Useful %</th>
                          <th>Meetings</th>
                          <th>Meeting %</th>
                          <th>Success %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {weeks.map((w) => (
                          <tr key={w.weekStart}>
                            <td className="pr-td-strong">{formatDay(w.weekStart, true)}</td>
                            <td>{w.activeDays}</td>
                            <td className="pr-td-num">{fmtNum(w.systemLeads)}</td>
                            <td className="pr-td-num">{fmtNum(w.usefulLeads)}</td>
                            <td>{fmtPct(w.usefulRate)}</td>
                            <td className="pr-td-num">{fmtNum(w.meetings)}</td>
                            <td>{fmtPct(w.meetingRate)}</td>
                            <td>{fmtPct(w.successRate)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="ap-footnote">Weeks run Monday to Sunday; the first and last week may be partial for the selected range.</p>
                </div>
              )}

              {/* ---- day by day ---- */}
              {!loading && daily.length > 0 && (
                <div className="pr-card">
                  <div className="pr-card-head">
                    <h3>Day by day</h3>
                  </div>
                  <div className="pr-table-wrap ap-day-scroll">
                    <table className="pr-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Searches</th>
                          <th>System Leads</th>
                          <th>Useful</th>
                          <th>Meetings</th>
                          <th>Useful %</th>
                          <th>Success %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...daily].reverse().map((d) => (
                          <tr key={d.date}>
                            <td className="pr-td-strong">{formatDay(d.date, true)}</td>
                            <td>{d.searches}</td>
                            <td className="pr-td-num">{fmtNum(d.systemLeads)}</td>
                            <td className="pr-td-num">{fmtNum(d.usefulLeads)}</td>
                            <td className="pr-td-num">{fmtNum(d.meetings)}</td>
                            <td>{fmtPct(d.usefulRate)}</td>
                            <td>{fmtPct(d.successRate)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ---- notes ---- */}
              {!loading && data?.notes?.length > 0 && (
                <div className="pr-card">
                  <div className="pr-card-head">
                    <h3>Your notes</h3>
                  </div>
                  <ul className="ap-notes">
                    {data.notes.map((n) => (
                      <li key={n.date}>
                        <span className="ap-note-date">{formatDay(n.date, true)}</span>
                        <span>{n.note}</span>
                        <span className="pr-td-muted">
                          {n.usefulLeads} useful · {n.meetings} meetings
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}