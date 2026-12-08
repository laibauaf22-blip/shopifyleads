import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAdminActivity, getAdminActivityTrend } from '../../api';

const TAB_TO_RANGE = { day: 'today', week: 'week', month: 'month', custom: 'today' };

function fmtDuration(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function fmtLastSeen(value) {
  if (!value) return '—';
  // Stored as UTC without a zone marker.
  const raw = String(value);
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw}Z`);
  if (isNaN(d)) return '—';
  return d.toLocaleString('en-US', {
    timeZone: 'Asia/Karachi',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

const th = { padding: '8px 6px', whiteSpace: 'nowrap' };
const td = { padding: '8px 6px', whiteSpace: 'nowrap' };

const TREND_TABS = [
  { key: 'day', label: 'Daily', hint: 'Last 30 days' },
  { key: 'week', label: 'Weekly', hint: 'Last 12 weeks (week starts Monday)' },
  { key: 'month', label: 'Monthly', hint: 'Last 12 months' },
];

function fmtBucket(bucket, granularity) {
  // bucket is 'YYYY-MM-DD' (already in Pakistan time) — format without any timezone shifting.
  const [y, m, d] = String(bucket).split('-').map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  if (isNaN(date)) return bucket;
  if (granularity === 'month') {
    return date.toLocaleString('en-US', { timeZone: 'UTC', month: 'short', year: 'numeric' });
  }
  const label = date.toLocaleString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
  return granularity === 'week' ? `Week of ${label}` : `${label}, ${y}`;
}

// Screen-time chart (all users combined): smooth gradient WAVE lines —
// one curve for active time, one for idle time — with faint vertical grid
// lines, ends that fade out, and a glowing pulse dot on the hovered point.
// Has its own Daily / Weekly / Monthly switcher, independent of the
// dashboard's Today/Week/Month tab.
//
// The backend only returns days/weeks/months that HAD activity, so the
// rows are padded here with zero-buckets for the whole window (30 days /
// 12 weeks / 12 months). Without that, 2 days of data become 2 points and
// the "wave" turns into one long diagonal line.
const ST = {
  card: {
    marginTop: 22,
    padding: '18px 22px 16px',
    borderRadius: 22,
    background: 'var(--st-card-bg, #fcfbff)',
    boxShadow: '0 6px 22px rgba(79, 70, 229, 0.08)',
  },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  title: { margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--st-title, #14122b)' },
  tabs: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: 5,
    borderRadius: 999,
    background: '#fff',
    border: '1px solid #e9e7f5',
    boxShadow: '0 3px 14px rgba(99, 72, 255, 0.10)',
  },
  tab: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    padding: '8px 20px',
    borderRadius: 999,
    fontSize: 15,
    fontWeight: 700,
    lineHeight: 1.2,
    color: '#6b7280',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  tabActive: {
    background: 'linear-gradient(135deg, #6c4dff 0%, #4a2fd4 100%)',
    color: '#fff',
    boxShadow: '0 6px 16px rgba(99, 72, 255, 0.40)',
  },
  meta: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', margin: '8px 0 4px' },
  hint: { margin: 0, fontSize: 13, color: '#6b6a80' },
  legend: { display: 'flex', gap: 14, fontSize: 13, color: '#3a3951' },
  dot: { display: 'inline-block', width: 9, height: 9, borderRadius: 999, marginRight: 5 },
  msg: { margin: '8px 0', fontSize: 14, color: '#6b6a80' },
  tip: {
    position: 'absolute',
    top: 4,
    transform: 'translateX(-50%)',
    background: '#fff',
    border: '1px solid #eceaf5',
    borderRadius: 10,
    padding: '7px 10px',
    boxShadow: '0 6px 18px rgba(20, 18, 43, 0.12)',
    fontSize: 12,
    color: '#3a3951',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    zIndex: 2,
  },
};

const CH_H = 210; // fixed chart height in px (width follows the card)
const CH_L = 52;
const CH_R = 14;
const CH_T = 12;
const CH_B = 28; // room for the date labels inside the svg

// Round-number y-axis step (in seconds) so the max has ~4-5 ticks.
function niceStep(maxSeconds) {
  const steps = [300, 600, 900, 1800, 3600, 7200, 10800, 14400, 21600, 28800, 43200, 86400];
  return steps.find((s) => maxSeconds / s <= 4) || 86400;
}

// Smooth curve through points that never overshoots (monotone cubic /
// Fritsch–Carlson) — so a dip to 0 never draws below the baseline.
function smoothPath(pts) {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
  if (n === 2) return `M ${pts[0][0]} ${pts[0][1]} L ${pts[1][0]} ${pts[1][1]}`;
  const dx = [];
  const d = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(pts[i + 1][0] - pts[i][0]);
    d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  }
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i += 1) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * d[i];
        m[i + 1] = t * b * d[i];
      }
    }
  }
  let path = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < n - 1; i += 1) {
    const h = dx[i];
    path += ` C ${pts[i][0] + h / 3} ${pts[i][1] + (m[i] * h) / 3}, ${pts[i + 1][0] - h / 3} ${
      pts[i + 1][1] - (m[i + 1] * h) / 3
    }, ${pts[i + 1][0]} ${pts[i + 1][1]}`;
  }
  return path;
}

function fmtShort(bucket, granularity) {
  const [y, m, d] = String(bucket).split('-').map(Number);
  const date = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  if (isNaN(date)) return bucket;
  if (granularity === 'month') {
    return date.toLocaleString('en-US', { timeZone: 'UTC', month: 'short', year: '2-digit' });
  }
  return date.toLocaleString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
}

const pad2 = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;

// Fill the whole window with zero-buckets (same bucket keys the backend
// uses: day = YYYY-MM-DD, week = that week's Monday, month = YYYY-MM-01),
// anchored to "now" in Pakistan time like the backend's date_trunc.
function fillBuckets(rows, granularity) {
  if (!rows || rows.length === 0) return [];
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
  const [ty, tm, td] = todayStr.split('-').map(Number);
  let anchor = new Date(Date.UTC(ty, tm - 1, td));
  if (granularity === 'week') {
    anchor = new Date(anchor.getTime() - ((anchor.getUTCDay() + 6) % 7) * 86400000);
  } else if (granularity === 'month') {
    anchor = new Date(Date.UTC(ty, tm - 1, 1));
  }
  const count = granularity === 'day' ? 30 : 12;
  const byKey = new Map(rows.map((r) => [r.bucket, r]));
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    let d;
    if (granularity === 'day') d = new Date(anchor.getTime() - i * 86400000);
    else if (granularity === 'week') d = new Date(anchor.getTime() - i * 7 * 86400000);
    else d = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - i, 1));
    const key = keyOf(d);
    out.push(byKey.get(key) || { bucket: key, active: 0, idle: 0, hidden: 0, users: 0 });
  }
  // Safety net: if the backend ever returns a bucket key we didn't generate,
  // fall back to the raw rows instead of silently showing an empty chart.
  const matched = out.filter((r) => byKey.has(r.bucket)).length;
  return matched === 0 ? rows : out;
}

function Glow({ cx, cy, color }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="8" fill={color} opacity="0.2">
        <animate attributeName="r" values="7;14;7" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.28;0.05;0.28" dur="2s" repeatCount="indefinite" />
      </circle>
      <circle cx={cx} cy={cy} r="7" fill={color} opacity="0.25" />
      <circle cx={cx} cy={cy} r="4.5" fill={color} stroke="#fff" strokeWidth="1.5" />
    </g>
  );
}

function ScreenTimeTrend() {
  const [granularity, setGranularity] = useState('day');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState(null);
  const [width, setWidth] = useState(800);
  const wrapRef = useRef(null);

  // Measure the real card width so the svg is drawn 1:1 in pixels — it never
  // gets stretched taller on wide screens, and lines/dots keep their size.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => setWidth(Math.max(320, Math.round(el.clientWidth)));
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading, error]);

  useEffect(() => {
    let cancelled = false;
    const load = async (first) => {
      if (first) setLoading(true);
      try {
        const res = await getAdminActivityTrend(granularity);
        if (!cancelled) {
          setRows(res.rows || []);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err?.response?.data?.error || err.message || 'Unable to load screen time trend.');
      } finally {
        if (!cancelled && first) setLoading(false);
      }
    };
    load(true);
    const id = setInterval(() => load(false), 60000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [granularity]);

  const current = TREND_TABS.find((t) => t.key === granularity);

  const chart = useMemo(() => {
    const list = fillBuckets(rows, granularity);
    const n = list.length;
    if (n === 0) return null;
    const rawMax = Math.max(1, ...list.map((d) => Math.max(d.active, d.idle)));
    const step = niceStep(rawMax);
    const max = Math.max(step, Math.ceil(rawMax / step) * step);
    const iw = width - CH_L - CH_R;
    const ih = CH_H - CH_T - CH_B;
    const base = CH_T + ih;
    const x = (i) => (n === 1 ? CH_L + iw / 2 : CH_L + (iw * i) / (n - 1));
    const y = (v) => base - (v / max) * ih;

    const activePath = smoothPath(list.map((d, i) => [x(i), y(d.active)]));
    const idlePath = smoothPath(list.map((d, i) => [x(i), y(d.idle)]));
    const ticks = [];
    for (let v = 0; v <= max; v += step) ticks.push({ v, y: y(v) });
    const labelStep = n <= 8 ? 1 : n <= 14 ? 2 : Math.ceil(n / 7);
    const colW = n > 1 ? iw / (n - 1) : 80;

    return { list, n, base, ih, x, y, activePath, idlePath, ticks, labelStep, colW };
  }, [rows, granularity, width]);

  const hovered = chart && hover !== null ? chart.list[hover] : null;

  return (
    <div style={ST.card}>
      <div style={ST.head}>
        <h4 style={ST.title}>Screen time (all users)</h4>
        <div style={ST.tabs}>
          {TREND_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              style={{ ...ST.tab, ...(granularity === t.key ? ST.tabActive : null) }}
              onClick={() => {
                setHover(null);
                setGranularity(t.key);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div style={ST.meta}>
        <p style={ST.hint}>{current?.hint}</p>
        <div style={ST.legend}>
          <span>
            <i style={{ ...ST.dot, background: 'linear-gradient(90deg,#a855f7,#2f6bff)' }} />
            Active
          </span>
          <span>
            <i style={{ ...ST.dot, background: 'linear-gradient(90deg,#ff9a5a,#ec4899)' }} />
            Idle
          </span>
        </div>
      </div>

      {error ? (
        <p style={{ ...ST.msg, color: '#dc2626' }}>{error}</p>
      ) : loading ? (
        <p style={ST.msg}>Loading…</p>
      ) : !chart ? (
        <p style={ST.msg}>No screen time recorded for this period yet.</p>
      ) : (
        <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
          <svg width={width} height={CH_H} viewBox={`0 0 ${width} ${CH_H}`} style={{ display: 'block', overflow: 'visible' }}>
            <defs>
              {/* userSpaceOnUse so the gradient still works on a perfectly flat line */}
              <linearGradient id="st-wave-active" gradientUnits="userSpaceOnUse" x1={CH_L} y1="0" x2={width - CH_R} y2="0">
                <stop offset="0%" stopColor="#a855f7" stopOpacity="0" />
                <stop offset="8%" stopColor="#a855f7" stopOpacity="1" />
                <stop offset="55%" stopColor="#6366f1" />
                <stop offset="92%" stopColor="#1f6bff" stopOpacity="1" />
                <stop offset="100%" stopColor="#1f6bff" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="st-wave-idle" gradientUnits="userSpaceOnUse" x1={CH_L} y1="0" x2={width - CH_R} y2="0">
                <stop offset="0%" stopColor="#ff9a5a" stopOpacity="0" />
                <stop offset="8%" stopColor="#ff9a5a" stopOpacity="1" />
                <stop offset="55%" stopColor="#f97aa0" />
                <stop offset="92%" stopColor="#ec4899" stopOpacity="1" />
                <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* y-axis labels + very light horizontal baseline guides */}
            {chart.ticks.map((t) => (
              <g key={t.v}>
                <line x1={CH_L} x2={width - CH_R} y1={t.y} y2={t.y} stroke="#f0eff6" strokeWidth="1" />
                <text x={CH_L - 10} y={t.y} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="#9594a8">
                  {t.v === 0 ? '0' : fmtDuration(t.v)}
                </text>
              </g>
            ))}

            {/* faint vertical grid lines + date labels */}
            {chart.list.map((d, i) =>
              i % chart.labelStep === 0 ? (
                <g key={d.bucket}>
                  <line x1={chart.x(i)} x2={chart.x(i)} y1={CH_T} y2={chart.base} stroke="#e6e5ee" strokeWidth="1" />
                  <text x={chart.x(i)} y={chart.base + 18} textAnchor="middle" fontSize="11" fill="#6b6a80">
                    {fmtShort(d.bucket, granularity)}
                  </text>
                </g>
              ) : null
            )}

            {chart.n > 1 && (
              <>
                <path d={chart.idlePath} fill="none" stroke="url(#st-wave-idle)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                <path d={chart.activePath} fill="none" stroke="url(#st-wave-active)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}

            {/* small dots on days that actually had activity */}
            {chart.list.map((d, i) => (
              <g key={`pt-${d.bucket}`}>
                {d.idle > 0 && hover !== i && <circle cx={chart.x(i)} cy={chart.y(d.idle)} r="3" fill="#ec4899" stroke="#fff" strokeWidth="1" />}
                {d.active > 0 && hover !== i && <circle cx={chart.x(i)} cy={chart.y(d.active)} r="3.5" fill="#6366f1" stroke="#fff" strokeWidth="1" />}
              </g>
            ))}

            {hover !== null && chart.list[hover] && (
              <>
                <Glow cx={chart.x(hover)} cy={chart.y(chart.list[hover].idle)} color="#ec4899" />
                <Glow cx={chart.x(hover)} cy={chart.y(chart.list[hover].active)} color="#6366f1" />
              </>
            )}

            {chart.list.map((d, i) => (
              <rect
                key={`hit-${d.bucket}`}
                x={chart.x(i) - chart.colW / 2}
                y={CH_T}
                width={chart.colW}
                height={chart.ih}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover((c) => (c === i ? null : c))}
              />
            ))}
          </svg>

          {hovered && (
            <div style={{ ...ST.tip, left: Math.min(width - 90, Math.max(90, chart.x(hover))) }}>
              <div style={{ fontWeight: 700, marginBottom: 3 }}>{fmtBucket(hovered.bucket, granularity)}</div>
              {hovered.active + hovered.idle === 0 ? (
                <div style={{ opacity: 0.7 }}>No activity</div>
              ) : (
                <>
                  <div>
                    <i style={{ ...ST.dot, background: '#6366f1' }} />
                    Active: {fmtDuration(hovered.active)}
                  </div>
                  <div>
                    <i style={{ ...ST.dot, background: '#ec4899' }} />
                    Idle: {fmtDuration(hovered.idle)}
                  </div>
                  <div style={{ marginTop: 3, opacity: 0.8 }}>
                    Total {fmtDuration(hovered.active + hovered.idle)} · {hovered.users} user{hovered.users === 1 ? '' : 's'}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Admin "User Activity" panel — per-user screen time (active / idle / on
 * another tab), tab switches, how many searches were started and how many
 * of those were followed by leaving the tab within 60s. Data comes from
 * GET /api/admin/activity, fed by utils/activityTracker.js in the browser.
 */
export default function UserActivityPanel({ tab, customRange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const waitingForCustom = tab === 'custom' && !customRange;

  const load = useCallback(
    async (first = false) => {
      if (waitingForCustom) {
        setLoading(false);
        return;
      }
      if (first) setLoading(true);
      try {
        const res = await getAdminActivity(TAB_TO_RANGE[tab] || 'today', tab === 'custom' ? customRange : null);
        setData(res);
        setError(null);
      } catch (err) {
        setError(err?.response?.data?.error || err.message || 'Unable to load user activity.');
      } finally {
        if (first) setLoading(false);
      }
    },
    [tab, customRange, waitingForCustom]
  );

  useEffect(() => {
    load(true);
    const id = setInterval(() => load(false), 30000); // keep "online now" fresh
    return () => clearInterval(id);
  }, [load]);

  const rows = data?.rows || [];
  const totals = data?.totals;

  return (
    <div className="pr-card" style={{ marginTop: 16 }}>
      <div className="pr-card-head">
        <h3>User Activity</h3>
        {totals && <span style={{ opacity: 0.7, fontSize: 14 }}>{totals.onlineNow} online now</span>}
      </div>
      <p style={{ margin: '0 0 12px', opacity: 0.8, fontSize: 14 }}>
        Active = tab open and user interacting. Idle = tab open but no mouse/keyboard for 2+ minutes. Other tab =
        user was on another tab/window. "Left after search" = searches where the user switched away or closed the
        tab within 60 seconds of starting.
      </p>

      {waitingForCustom ? (
        <p>Pick a date range above and press "Apply".</p>
      ) : error ? (
        <p style={{ color: '#dc2626' }}>{error}</p>
      ) : loading ? (
        <p>Loading…</p>
      ) : rows.length === 0 ? (
        <p>No activity recorded for this period yet.</p>
      ) : (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ textAlign: 'left', opacity: 0.7 }}>
                  <th style={th}>User</th>
                  <th style={th}>Screen time</th>
                  <th style={th}>Active</th>
                  <th style={th}>Idle</th>
                  <th style={th}>Other tab</th>
                  <th style={th}>Tab switches</th>
                  <th style={th}>Searches</th>
                  <th style={th}>Left after search</th>
                  <th style={th}>Last seen</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.userId} style={{ borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                    <td style={td}>
                      <Link to={`/admin/users/${r.userId}`} style={{ color: 'inherit', textDecoration: 'underline' }}>
                        {r.name || r.email}
                      </Link>
                      {r.name && <span style={{ opacity: 0.6 }}> ({r.email})</span>}
                    </td>
                    <td style={td}>{fmtDuration(r.screenSeconds)}</td>
                    <td style={td}>{fmtDuration(r.activeSeconds)}</td>
                    <td style={td}>{fmtDuration(r.idleSeconds)}</td>
                    <td style={td}>{fmtDuration(r.hiddenSeconds)}</td>
                    <td style={td}>{r.tabSwitches}</td>
                    <td style={td}>{r.searches}</td>
                    <td style={td}>
                      {r.leftAfterSearch}
                      {r.searches > 0 && <span style={{ opacity: 0.6 }}> / {r.searches}</span>}
                    </td>
                    <td style={td}>
                      {r.online ? <span style={{ color: '#16a34a' }}>● Online</span> : fmtLastSeen(r.lastSeenAt)}
                    </td>
                  </tr>
                ))}
                {totals && (
                  <tr style={{ borderTop: '2px solid rgba(128,128,128,0.35)', fontWeight: 600 }}>
                    <td style={td}>Total</td>
                    <td style={td}>{fmtDuration(totals.screenSeconds)}</td>
                    <td style={td}>{fmtDuration(totals.activeSeconds)}</td>
                    <td style={td}>{fmtDuration(totals.idleSeconds)}</td>
                    <td style={td}>{fmtDuration(totals.hiddenSeconds)}</td>
                    <td style={td}>{totals.tabSwitches}</td>
                    <td style={td}>{totals.searches}</td>
                    <td style={td}>{totals.leftAfterSearch}</td>
                    <td style={td} />
                  </tr>
                )}
              </tbody>
            </table>
          </div>

        </>
      )}

      <ScreenTimeTrend />
    </div>
  );
}