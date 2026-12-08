import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import AnalyticsSummary from '../components/analytics/AnalyticsSummary.jsx';
import LeadsActivityChart from '../components/analytics/LeadsActivityChart.jsx';
import SourcesDonut from '../components/analytics/SourcesDonut.jsx';
import RecentActivity from '../components/analytics/RecentActivity.jsx';
import { useAuthUser } from '../utils/auth.js';
import {
  getAnalyticsOverview,
  getAnalyticsOverviewCustom,
  getAnalyticsTimeseries,
  getAnalyticsSources,
  getAnalyticsRecent,
} from '../api';
import { pageMotionProps } from '../utils/pageTransition.js';
import './progressReport.css';

// Live-update polling interval (Option A from the implementation guide —
// safe polling first; the existing app already polls scrape progress the
// same way). 8s keeps the report feeling live without hammering the API.
const POLL_MS = 8000;

// Tab -> the range value each endpoint expects. Overview/sources/saved use
// today|week|month; timeseries uses day|week|month — same tab, different
// vocabulary on the wire.
const TAB_TO_OVERVIEW_RANGE = { day: 'today', week: 'week', month: 'month' };

// Human-readable label for the currently selected tab — shown in the date
// pill alongside the actual dates (see pr-range-pill below) so it's clear
// the Daily/Weekly/Monthly buttons inside the Leads Activity card are what
// controls this exact range, not just the chart underneath them.
const TAB_LABELS = { day: 'Daily', week: 'Weekly', month: 'Monthly' };

// Current-period [start, end] for a given tab, in UTC — mirrors the
// backend's own resolveRange() in analyticsController.js so the trend
// comparison lines up with what /overview actually returned.
function currentWindow(tab) {
  const now = new Date();
  if (tab === 'week') return { start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: now };
  if (tab === 'month') return { start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), end: now };
  return { start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())), end: now };
}

function formatRangeLabel(start, end) {
  const opts = { month: 'short', day: 'numeric' };
  const startStr = start.toLocaleDateString(undefined, opts);
  const endStr = end.toLocaleDateString(undefined, { ...opts, year: 'numeric' });
  return `${startStr} – ${endStr}`;
}

// Percentage change of `curr` vs `prev`, or null when there's nothing to
// compare against (avoids a misleading "+∞%"/"-100%" off a zero baseline).
function pctChange(curr, prev) {
  if (!prev) return curr > 0 ? null : 0;
  return ((curr - prev) / prev) * 100;
}

export default function ProgressReportPage() {
  const user = useAuthUser();
  const [tab, setTab] = useState('day');
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState(null);
  const [timeseries, setTimeseries] = useState(null);
  const [sources, setSources] = useState(null);
  const [recentJobs, setRecentJobs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Range pill dropdown (top-right "Daily · date" badge) — clicking it opens
  // Daily/Weekly/Monthly options that drive the exact same `tab` state as
  // the chart's own tabs, so both stay in sync automatically.
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const rangeMenuRef = useRef(null);

  const inFlightRef = useRef(false);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  // Close the dropdown on an outside click.
  useEffect(() => {
    function handleClickOutside(e) {
      if (rangeMenuRef.current && !rangeMenuRef.current.contains(e.target)) {
        setRangeMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadAll = useCallback(async (isFirstLoad = false) => {
    // Avoid overlapping requests — if the previous poll hasn't resolved yet,
    // skip this tick instead of piling more requests up.
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isFirstLoad) setLoading(true);

    const currentTab = tabRef.current;
    const overviewRange = TAB_TO_OVERVIEW_RANGE[currentTab] || 'today';
    const { start, end } = currentWindow(currentTab);
    const periodMs = Math.max(end - start, 60 * 1000);
    const prevEnd = start;
    const prevStart = new Date(prevEnd.getTime() - periodMs);

    try {
      const [overviewData, timeseriesData, sourcesData, recentData, prevOverviewData] = await Promise.all([
        getAnalyticsOverview(overviewRange),
        getAnalyticsTimeseries(currentTab),
        getAnalyticsSources(overviewRange),
        getAnalyticsRecent(20),
        getAnalyticsOverviewCustom(prevStart, prevEnd).catch(() => null),
      ]);
      setOverview(overviewData);
      setTimeseries(timeseriesData);
      setSources(sourcesData);
      setRecentJobs(recentData.jobs || []);
      setTrends(
        prevOverviewData
          ? {
              totalLeads: pctChange(overviewData.totalLeads, prevOverviewData.totalLeads),
              successful: pctChange(overviewData.successful, prevOverviewData.successful),
              failed: pctChange(overviewData.failed, prevOverviewData.failed),
              saved: pctChange(overviewData.saved, prevOverviewData.saved),
            }
          : null
      );
      setError(null);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to load report.');
    } finally {
      inFlightRef.current = false;
      if (isFirstLoad) setLoading(false);
    }
  }, []);

  // Re-fetch immediately whenever the tab changes, then keep polling on the
  // fixed interval below regardless of tab (the interval doesn't reset).
  useEffect(() => {
    loadAll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    const timer = setInterval(() => loadAll(false), POLL_MS);
    return () => clearInterval(timer);
  }, [loadAll]);

  // Post-login only — guests get bounced to /login, same pattern used
  // elsewhere in the app for auth-gated actions.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isRunningNow = (recentJobs || []).some((j) => ['running', 'searching', 'scraping'].includes(j.status));
  const { start: rangeStart, end: rangeEnd } = currentWindow(tab);

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <h1>Progress Report</h1>
              <p>Your daily, weekly, and monthly lead-generation analytics.</p>
            </div>
            <div className="pr-page-head-right">
              {isRunningNow && (
                <span className="pr-live-pill">
                  <span className="pr-live-dot" /> Live • Updating
                </span>
              )}
              <div className="pr-range-dropdown" ref={rangeMenuRef}>
                <button
                  type="button"
                  className="pr-range-pill pr-range-pill-btn"
                  onClick={() => setRangeMenuOpen((open) => !open)}
                  aria-haspopup="listbox"
                  aria-expanded={rangeMenuOpen}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span className="pr-range-pill-tab">{TAB_LABELS[tab]}</span>
                  <span className="pr-range-pill-sep">·</span>
                  {formatRangeLabel(rangeStart, rangeEnd)}
                  <svg
                    className={`pr-range-pill-chevron${rangeMenuOpen ? ' pr-range-pill-chevron-open' : ''}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {rangeMenuOpen && (
                  <ul className="pr-range-menu" role="listbox">
                    {Object.entries(TAB_LABELS).map(([value, label]) => (
                      <li key={value}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={tab === value}
                          className={`pr-range-menu-item${tab === value ? ' pr-range-menu-item-active' : ''}`}
                          onClick={() => {
                            setTab(value);
                            setRangeMenuOpen(false);
                          }}
                        >
                          {label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {error ? (
            <div className="pr-card pr-error-card">
              <p>Unable to load report. {error}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={() => loadAll(true)}>
                Retry
              </button>
            </div>
          ) : (
            <>
              <AnalyticsSummary overview={overview} trends={trends} loading={loading} />

              <div className="pr-grid-2">
                <LeadsActivityChart data={timeseries} loading={loading} activeTab={tab} onTabChange={setTab} />
                <SourcesDonut sources={sources} loading={loading} />
              </div>

              <RecentActivity jobs={recentJobs} loading={loading} />
            </>
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}