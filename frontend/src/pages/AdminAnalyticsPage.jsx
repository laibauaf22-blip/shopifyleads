import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { useAuthUser } from '../utils/auth.js';
import { getAdminPerformanceEntries, getAdminPerformanceEntriesRange, saveAdminPerformanceEntries } from '../api';
import {
  PRESETS,
  addDays,
  displayName,
  fmtNum,
  fmtPct,
  formatDay,
  formatRange,
  presetRange,
  todayPkt,
} from '../utils/performanceDates.js';
import { pageMotionProps } from '../utils/pageTransition.js';
import './progressReport.css';
import './adminPerformance.css';

/**
 * Analytics page (/admin/analytics) — the "Enter useful leads & meetings"
 * form (moved here from the Team Performance page). Whatever is saved here
 * feeds the numbers on /admin/performance.
 */
export default function AdminAnalyticsPage() {
  const user = useAuthUser();
  const today = useMemo(() => todayPkt(), []);

  const [accessDenied, setAccessDenied] = useState(false);
  const [entryDate, setEntryDate] = useState(today);
  const [entryRows, setEntryRows] = useState([]);
  const [entryOthers, setEntryOthers] = useState([]);
  const [entryLoading, setEntryLoading] = useState(true);
  const [entryMsg, setEntryMsg] = useState(null); // { type: 'ok' | 'error', text }
  const [saving, setSaving] = useState(false);

  // ---- "View data" tab: any week / month / custom range, day by day ----
  const [mode, setMode] = useState('enter'); // 'enter' | 'view'
  const [preset, setPreset] = useState('week');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [customRange, setCustomRange] = useState(null);
  const [customError, setCustomError] = useState(null);
  const [viewData, setViewData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState(null);

  const range = useMemo(
    () => (preset === 'custom' ? customRange : presetRange(preset, today)),
    [preset, customRange, today]
  );

  const loadView = useCallback(async () => {
    if (!range) return;
    setViewLoading(true);
    try {
      setViewData(await getAdminPerformanceEntriesRange(range.from, range.to));
      setViewError(null);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) setAccessDenied(true);
      else setViewError(err?.response?.data?.error || err.message || 'Unable to load data.');
    } finally {
      setViewLoading(false);
    }
  }, [range]);

  // Reload whenever the tab is opened or the range changes (so numbers just
  // saved in the "Enter data" tab are always included).
  useEffect(() => {
    if (mode === 'view') loadView();
  }, [mode, loadView]);

  function applyCustomRange() {
    setCustomError(null);
    if (!customFrom || !customTo) return setCustomError('Please select both dates.');
    if (customFrom > customTo) return setCustomError('Start date must be before the end date.');
    if (customTo > today) return setCustomError('End date cannot be in the future.');
    setCustomRange({ from: customFrom, to: customTo });
  }

  // "Edit" on a row of the day-by-day table: jump to that day in the entry form.
  function editDay(day) {
    setEntryDate(day);
    setMode('enter');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const loadEntries = useCallback(async (date) => {
    setEntryLoading(true);
    setEntryMsg(null);
    try {
      const data = await getAdminPerformanceEntries(date);
      setEntryRows(
        (data.rows || []).map((r) => ({
          ...r,
          usefulLeads: String(r.usefulLeads ?? 0),
          meetings: String(r.meetings ?? 0),
          note: r.note || '',
        }))
      );
      setEntryOthers(data.others || []);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) setAccessDenied(true);
      else setEntryMsg({ type: 'error', text: err?.response?.data?.error || err.message || 'Unable to load entries.' });
    } finally {
      setEntryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (entryDate) loadEntries(entryDate);
  }, [entryDate, loadEntries]);

  function updateEntry(userId, field, value) {
    setEntryMsg(null);
    setEntryRows((rows) => rows.map((r) => (r.userId === userId ? { ...r, [field]: value } : r)));
  }

  function addMember(userIdStr) {
    const id = Number(userIdStr);
    const member = entryOthers.find((o) => o.userId === id);
    if (!member) return;
    setEntryRows((rows) => [
      ...rows,
      { ...member, systemLeads: 0, usefulLeads: '0', meetings: '0', note: '', hasEntry: false },
    ]);
    setEntryOthers((others) => others.filter((o) => o.userId !== id));
  }

  async function handleSave() {
    const payload = [];
    for (const r of entryRows) {
      const useful = Number(r.usefulLeads === '' ? 0 : r.usefulLeads);
      const meetings = Number(r.meetings === '' ? 0 : r.meetings);
      if (!Number.isInteger(useful) || useful < 0 || !Number.isInteger(meetings) || meetings < 0) {
        setEntryMsg({ type: 'error', text: `Please enter whole numbers (0 or more) for ${displayName(r)}.` });
        return;
      }
      payload.push({ userId: r.userId, usefulLeads: useful, meetings, note: r.note });
    }
    if (payload.length === 0) {
      setEntryMsg({ type: 'error', text: 'There is nobody to save for this date.' });
      return;
    }
    setSaving(true);
    try {
      await saveAdminPerformanceEntries(entryDate, payload);
      setEntryMsg({ type: 'ok', text: `Saved for ${formatDay(entryDate, true)}.` });
    } catch (err) {
      setEntryMsg({ type: 'error', text: err?.response?.data?.error || err.message || 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!user.isAdmin || accessDenied) return <Navigate to="/" replace />;

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <h1>Analytics</h1>
              <p>Enter how many of each member's leads were useful and how many led to a meeting.</p>
            </div>
            <div className="pr-page-head-right">
              <Link to="/admin" className="btn btn-secondary btn-compact">
                Admin
              </Link>
              <Link to="/admin/performance" className="btn btn-secondary btn-compact">
                View Team Performance
              </Link>
            </div>
          </div>

          <div className="pr-tabs pr-tabs--pill ap-mode-tabs">
            <button
              type="button"
              className={`pr-tab${mode === 'enter' ? ' is-active' : ''}`}
              onClick={() => setMode('enter')}
            >
              Enter data
            </button>
            <button
              type="button"
              className={`pr-tab${mode === 'view' ? ' is-active' : ''}`}
              onClick={() => setMode('view')}
            >
              View data (week / month)
            </button>
          </div>

          {mode === 'enter' ? (
          <div className="pr-card" id="ap-entry">
            <div className="pr-card-head">
              <h3>Enter useful leads &amp; meetings</h3>
            </div>
            <p className="ap-entry-help">
              Pick a day, then type how many of each member's leads were useful and how many led to a meeting. Weekly
              and monthly views on the Team Performance page are simply the total of these daily entries.
            </p>

            <div className="ap-entry-toolbar">
              <label className="ap-field">
                Date
                <input
                  type="date"
                  max={today}
                  value={entryDate}
                  onChange={(e) => e.target.value && setEntryDate(e.target.value)}
                />
              </label>
              <button type="button" className="btn btn-secondary btn-compact" onClick={() => setEntryDate(today)}>
                Today
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={() => setEntryDate(addDays(today, -1))}
              >
                Yesterday
              </button>
              {entryOthers.length > 0 && (
                <label className="ap-field">
                  Add another member
                  <select value="" onChange={(e) => addMember(e.target.value)}>
                    <option value="">Select…</option>
                    {entryOthers.map((o) => (
                      <option key={o.userId} value={o.userId}>
                        {displayName(o)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {entryLoading ? (
              <div className="pr-skel pr-skel-table" />
            ) : entryRows.length === 0 ? (
              <div className="pr-empty">
                Nobody pulled leads on {formatDay(entryDate, true)}. Use "Add another member" to log numbers anyway.
              </div>
            ) : (
              <div className="pr-table-wrap">
                <table className="pr-table ap-entry-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>System leads (that day)</th>
                      <th>Useful leads</th>
                      <th>Meetings</th>
                      <th>Useful %</th>
                      <th>Note (optional)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entryRows.map((r) => {
                      const useful = Number(r.usefulLeads || 0);
                      const meetings = Number(r.meetings || 0);
                      const usefulWarn = useful > r.systemLeads;
                      const meetingWarn = meetings > useful;
                      return (
                        <tr key={r.userId}>
                          <td>
                            <span className="pr-td-strong">{displayName(r)}</span>
                            <span className="pr-td-muted"> · {r.email}</span>
                          </td>
                          <td className="pr-td-num">{fmtNum(r.systemLeads)}</td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              inputMode="numeric"
                              className={`ap-num-input${usefulWarn ? ' is-warn' : ''}`}
                              value={r.usefulLeads}
                              onChange={(e) => updateEntry(r.userId, 'usefulLeads', e.target.value)}
                              title={usefulWarn ? 'More than the leads the system counted for this day' : undefined}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              inputMode="numeric"
                              className={`ap-num-input${meetingWarn ? ' is-warn' : ''}`}
                              value={r.meetings}
                              onChange={(e) => updateEntry(r.userId, 'meetings', e.target.value)}
                              title={meetingWarn ? 'More meetings than useful leads' : undefined}
                            />
                          </td>
                          <td className="pr-td-muted">
                            {r.systemLeads > 0 ? `${Math.round((useful / r.systemLeads) * 1000) / 10}%` : '—'}
                          </td>
                          <td>
                            <input
                              type="text"
                              maxLength={500}
                              className="ap-note-input"
                              placeholder="e.g. 2 meetings booked for Monday"
                              value={r.note}
                              onChange={(e) => updateEntry(r.userId, 'note', e.target.value)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="ap-entry-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving || entryLoading || entryRows.length === 0}
              >
                {saving ? 'Saving…' : `Save for ${formatDay(entryDate)}`}
              </button>
              {entryMsg && (
                <span className={entryMsg.type === 'ok' ? 'ap-msg-ok' : 'ap-msg-error'}>{entryMsg.text}</span>
              )}
            </div>
          </div>
          ) : (
            <>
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

              {viewError ? (
                <div className="pr-card pr-error-card">
                  <p>{viewError}</p>
                  <button type="button" className="btn btn-secondary btn-compact" onClick={loadView}>
                    Retry
                  </button>
                </div>
              ) : (
                <>
                  <div className="pr-detail-stats ap-stats4">
                    <div className="pr-detail-stat">
                      <strong>{viewLoading || !viewData ? '…' : fmtNum(viewData.totals.systemLeads)}</strong>
                      <span>System leads</span>
                    </div>
                    <div className="pr-detail-stat pr-detail-stat-ok">
                      <strong>{viewLoading || !viewData ? '…' : fmtNum(viewData.totals.usefulLeads)}</strong>
                      <span>Useful leads · {viewData ? fmtPct(viewData.totals.usefulRate) : '—'}</span>
                    </div>
                    <div className="pr-detail-stat">
                      <strong>{viewLoading || !viewData ? '…' : fmtNum(viewData.totals.meetings)}</strong>
                      <span>Meetings · {viewData ? fmtPct(viewData.totals.meetingRate) : '—'} of useful</span>
                    </div>
                    <div className="pr-detail-stat">
                      <strong>{viewLoading || !viewData ? '…' : fmtPct(viewData.totals.successRate)}</strong>
                      <span>Overall success</span>
                    </div>
                  </div>

                  <div className="pr-card ap-view-card">
                    <div className="pr-card-head">
                      <h3>By member</h3>
                    </div>
                    {viewLoading && !viewData ? (
                      <div className="pr-skel pr-skel-table" />
                    ) : !viewData || viewData.members.length === 0 ? (
                      <div className="pr-empty">No leads or entries in this range.</div>
                    ) : (
                      <div className="pr-table-wrap">
                        <table className="pr-table">
                          <thead>
                            <tr>
                              <th>Member</th>
                              <th>System leads</th>
                              <th>Useful</th>
                              <th>Useful %</th>
                              <th>Meetings</th>
                              <th>Success %</th>
                              <th>Days entered</th>
                            </tr>
                          </thead>
                          <tbody>
                            {viewData.members.map((m) => (
                              <tr key={m.userId}>
                                <td>
                                  <span className="pr-td-strong">{displayName(m)}</span>
                                  <span className="pr-td-muted"> · {m.email}</span>
                                </td>
                                <td className="pr-td-num">{fmtNum(m.systemLeads)}</td>
                                <td className="pr-td-num">{fmtNum(m.usefulLeads)}</td>
                                <td>{fmtPct(m.usefulRate)}</td>
                                <td className="pr-td-num">{fmtNum(m.meetings)}</td>
                                <td>{fmtPct(m.successRate)}</td>
                                <td className="pr-td-muted">{m.daysWithEntry}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="pr-card ap-view-card">
                    <div className="pr-card-head">
                      <h3>
                        Day by day <span className="ap-card-hint">· newest first, click Edit to change a day</span>
                      </h3>
                    </div>
                    {viewLoading && !viewData ? (
                      <div className="pr-skel pr-skel-table" />
                    ) : !viewData || viewData.rows.length === 0 ? (
                      <div className="pr-empty">Nothing to show for this range.</div>
                    ) : (
                      <div className="pr-table-wrap">
                        <div className="pr-table-scroll">
                          <table className="pr-table">
                            <thead>
                              <tr>
                                <th>Date</th>
                                <th>Member</th>
                                <th>System leads</th>
                                <th>Useful</th>
                                <th>Meetings</th>
                                <th>Useful %</th>
                                <th>Note</th>
                                <th />
                              </tr>
                            </thead>
                            <tbody>
                              {viewData.rows.map((r) => (
                                <tr key={`${r.date}-${r.userId}`}>
                                  <td className="pr-td-strong">{formatDay(r.date, true)}</td>
                                  <td>{displayName(r)}</td>
                                  <td className="pr-td-num">{fmtNum(r.systemLeads)}</td>
                                  <td className="pr-td-num">
                                    {r.hasEntry ? fmtNum(r.usefulLeads) : <span className="pr-td-muted">not entered</span>}
                                  </td>
                                  <td className="pr-td-num">{r.hasEntry ? fmtNum(r.meetings) : '—'}</td>
                                  <td>{r.hasEntry ? fmtPct(r.usefulRate) : '—'}</td>
                                  <td className="pr-td-muted ap-note-cell">{r.note || '—'}</td>
                                  <td>
                                    <button type="button" className="btn btn-secondary btn-compact" onClick={() => editDay(r.date)}>
                                      Edit
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}