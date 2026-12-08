import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import AdminKpiCards from '../components/analytics/AdminKpiCards.jsx';
import LeadsTrendChart from '../components/analytics/LeadsTrendChart.jsx';
import UsersComparisonBarChart from '../components/analytics/UsersComparisonBarChart.jsx';
import CountryDonutChart from '../components/analytics/CountryDonutChart.jsx';
import SerperCreditsCard from '../components/analytics/SerperCreditsCard.jsx';
import QueriesTable from '../components/analytics/QueriesTable.jsx';
import SavedReportsPanel from '../components/analytics/SavedReportsPanel.jsx';
import AllowedEmailsPanel from '../components/analytics/AllowedEmailsPanel.jsx';
import UserActivityPanel from '../components/analytics/UserActivityPanel.jsx';
import { useAuthUser } from '../utils/auth.js';
import {
  getAdminOverview,
  getAdminTimeseries,
  getAdminLeadsByUser,
  getAdminLeadsByCountry,
  getAdminQueries,
  getAdminSerperUsage,
} from '../api';
import { pageMotionProps } from '../utils/pageTransition.js';
// Reusing the Progress Report's existing "pr-*" classes (cards, tabs,
// bars, donut, tables, skeleton shimmer) instead of writing a parallel
// stylesheet — see pages/progressReport.css.
import './progressReport.css';

// Tab -> the range value each endpoint expects. Same split as
// ProgressReportPage.jsx: overview/leads-by-user/leads-by-country/queries
// use today|week|month; timeseries uses day|week|month — same tab word,
// different vocabulary on the wire.
const TAB_TO_OVERVIEW_RANGE = { day: 'today', week: 'week', month: 'month' };

// A friendly, randomized "hi <name>" line for the top of the admin
// dashboard. The time-of-day part ("Good morning/afternoon/evening/night")
// is computed from the visitor's local clock; the closing line is picked
// at random from FRIENDLY_LINES so it reads a little differently on every
// visit/reload instead of always saying the exact same sentence.
const FRIENDLY_LINES = [
  'have a nice day! ✨',
  'hope your day is going great! 🌸',
  'wishing you a productive day! 💪',
  "let's make today count! 🚀",
  "glad to see you! 🌟",
  "here's to a great day ahead! ☀️",
  'hope everything is going smoothly! 🌼',
  'wishing you a wonderful day! 🎉',
  'ready when you are! 🙌',
  "you're doing amazing, keep it up! 💫",
];

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

// Picked once per mount (i.e. once per page load/visit) so the message
// doesn't change while the admin is sitting on the page, but does change
// the next time they open/refresh the dashboard.
function useAdminGreeting(user) {
  const [greeting] = useState(() => {
    const timePart = getTimeGreeting();
    const line = FRIENDLY_LINES[Math.floor(Math.random() * FRIENDLY_LINES.length)];
    const firstName = (user?.name || '').trim().split(' ')[0];
    return firstName ? `${timePart}, ${firstName} — ${line}` : `${timePart}! ${line}`;
  });
  return greeting;
}

/**
 * Admin dashboard — SITE-WIDE analytics (every user's leads/jobs combined),
 * visible only to the handful of accounts in the backend's ADMIN_EMAILS
 * (see backend/config.js#isAdminEmail + middleware/auth.js#requireAdmin).
 *
 * Phase 5: the KPI row and every chart/table below it are now the real
 * hand-rolled SVG/bar components (components/analytics/AdminKpiCards.jsx,
 * LeadsTrendChart.jsx, UsersComparisonBarChart.jsx, CountryDonutChart.jsx,
 * SerperCreditsCard.jsx, QueriesTable.jsx) — same data-fetching as Phase 4,
 * just real visuals instead of plain tables/numbers.
 *
 * GUARD: there is deliberately no hardcoded admin-email list shipped to
 * the frontend bundle (that list belongs on the backend only). Instead,
 * the very first admin API call doubles as the permission check — a 401
 * (not logged in) or 403 (logged in but not an admin) response bounces the
 * visitor away before any dashboard content is ever rendered, so a normal
 * user never sees so much as a flash of the shell.
 */
export default function AdminDashboardPage() {
  const user = useAuthUser();
  const greeting = useAdminGreeting(user);
  const [tab, setTab] = useState('day');
  const [overview, setOverview] = useState(null);
  const [timeseries, setTimeseries] = useState(null);
  const [leadsByUser, setLeadsByUser] = useState(null);
  const [leadsByCountry, setLeadsByCountry] = useState(null);
  const [queries, setQueries] = useState(null);
  const [serperUsage, setSerperUsage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // null = still checking; true/false once the first request resolves.
  // "accessDenied" specifically means a real 401/403 came back (as opposed
  // to e.g. a network error, which should show a retry instead of
  // bouncing a legitimate admin off the page over a flaky connection).
  const [accessDenied, setAccessDenied] = useState(null);

  // Custom date range ("Custom" tab): customStartInput/customEndInput are
  // the raw <input type="date"> values (uncommitted, typed live);
  // customRange is only set once "Apply" is pressed and validated — that's
  // the version loadAll() actually fetches with, so half-typed dates never
  // fire a request. Every admin endpoint already accepts ?start=&end= on
  // the backend (see backend/src/controllers/adminController.js), so this
  // just wires those same params through from the UI.
  const [customStartInput, setCustomStartInput] = useState('');
  const [customEndInput, setCustomEndInput] = useState('');
  const [customRange, setCustomRange] = useState(null); // { start, end } ISO strings, once applied
  const [customError, setCustomError] = useState(null);
  const todayStr = new Date().toISOString().slice(0, 10);

  const inFlightRef = useRef(false);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const customRangeRef = useRef(customRange);
  customRangeRef.current = customRange;

  const loadAll = useCallback(async (isFirstLoad = false) => {
    if (inFlightRef.current) return;

    const currentTab = tabRef.current;
    const activeCustomRange = currentTab === 'custom' ? customRangeRef.current : null;

    // On the Custom tab, wait for the admin to actually pick+apply both
    // dates before hitting any endpoint — nothing to fetch yet.
    if (currentTab === 'custom' && !activeCustomRange) {
      setLoading(false);
      return;
    }

    inFlightRef.current = true;
    if (isFirstLoad) setLoading(true);

    const overviewRange = TAB_TO_OVERVIEW_RANGE[currentTab] || 'today';
    const timeseriesRange = currentTab === 'custom' ? 'day' : currentTab;

    try {
      const [overviewData, timeseriesData, byUserData, byCountryData, queriesData, usageData] = await Promise.all([
        getAdminOverview(overviewRange, activeCustomRange),
        getAdminTimeseries(timeseriesRange, activeCustomRange),
        getAdminLeadsByUser(overviewRange, activeCustomRange),
        getAdminLeadsByCountry(overviewRange, activeCustomRange),
        getAdminQueries(overviewRange, 500, activeCustomRange),
        getAdminSerperUsage(),
      ]);
      setOverview(overviewData);
      setTimeseries(timeseriesData);
      setLeadsByUser(byUserData.rows || []);
      setLeadsByCountry(byCountryData.rows || []);
      setQueries(queriesData.rows || []);
      setSerperUsage(usageData.keys || []);
      setError(null);
      setAccessDenied(false);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        setAccessDenied(true);
      } else {
        setError(err?.response?.data?.error || err.message || 'Unable to load the admin dashboard.');
      }
    } finally {
      inFlightRef.current = false;
      if (isFirstLoad) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, customRange]);

  // Validates the two picked dates and, if valid, commits them as
  // customRange — which is what actually triggers the fetch (see the
  // effect above). Whole days: start at 00:00:00, end at 23:59:59.999, so
  // "same day" custom ranges behave like the existing "Today" tab.
  function handleApplyCustomRange() {
    setCustomError(null);
    if (!customStartInput || !customEndInput) {
      setCustomError('Please select both dates.');
      return;
    }
    const start = new Date(`${customStartInput}T00:00:00`);
    const end = new Date(`${customEndInput}T23:59:59.999`);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      setCustomError('Invalid date format.');
      return;
    }
    if (start > end) {
      setCustomError('Start date must be before the end date.');
      return;
    }
    const now = new Date();
    if (start > now) {
      setCustomError('Start date cannot be in the future.');
      return;
    }
    setCustomRange({ start: start.toISOString(), end: (end > now ? now : end).toISOString() });
  }

  // Not logged in at all -> straight to login, same as ProgressReportPage.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Logged in but the backend said no (401/403) -> quietly back to home.
  // This is the actual enforcement; everything else here is just UX so a
  // non-admin never sees the dashboard shell while that first call is in
  // flight.
  if (accessDenied) {
    return <Navigate to="/" replace />;
  }

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-admin-greeting">
            <span className="pr-admin-greeting-emoji" aria-hidden="true">👋</span>
            <span>{greeting}</span>
          </div>

          <div className="pr-page-head">
            <div>
              <h1>Admin Dashboard</h1>
              <p>Site-wide analytics across every user, leads, searches, and Serper credit usage.</p>
            </div>
            <div className="pr-page-head-right">
              <Link to="/admin" className="btn btn-secondary btn-compact">
                Admin
              </Link>
              <div className="pr-tabs pr-tabs--pill">
                {['day', 'week', 'month', 'custom'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`pr-tab${tab === t ? ' is-active' : ''}`}
                    onClick={() => setTab(t)}
                  >
                    {t === 'day' ? 'Today' : t === 'week' ? 'This Week' : t === 'month' ? 'This Month' : 'Custom'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {tab === 'custom' && (
            <div className="pr-card pr-custom-range">
              <div className="pr-custom-range-fields">
                <label>
                  Start date
                  <input
                    type="date"
                    max={todayStr}
                    value={customStartInput}
                    onChange={(e) => setCustomStartInput(e.target.value)}
                  />
                </label>
                <label>
                  End date
                  <input
                    type="date"
                    max={todayStr}
                    value={customEndInput}
                    onChange={(e) => setCustomEndInput(e.target.value)}
                  />
                </label>
                <button type="button" className="btn btn-primary btn-compact" onClick={handleApplyCustomRange}>
                  Apply
                </button>
              </div>
              {customError && <p className="pr-custom-range-error">{customError}</p>}
              {!customError && !customRange && <p className="pr-custom-range-hint">Select any past or present date range, then press "Apply".</p>}
              {!customError && customRange && (
                <p className="pr-custom-range-hint">
                  Showing: {customStartInput} to {customEndInput}
                </p>
              )}
            </div>
          )}

          {error ? (
            <div className="pr-card pr-error-card">
              <p>Unable to load the admin dashboard. {error}</p>
              <button type="button" className="btn btn-secondary btn-compact" onClick={() => loadAll(true)}>
                Retry
              </button>
            </div>
          ) : (
            <>
              <AdminKpiCards overview={overview} serperUsage={serperUsage} loading={loading} />

              <div className="pr-grid-2">
                <LeadsTrendChart data={timeseries} loading={loading} />
                <CountryDonutChart rows={leadsByCountry} loading={loading} />
              </div>

              <div className="pr-grid-2">
                <UsersComparisonBarChart rows={leadsByUser} loading={loading} />
                <SerperCreditsCard keys={serperUsage} loading={loading} />
              </div>

              <UserActivityPanel tab={tab} customRange={customRange} />

              <QueriesTable rows={queries} loading={loading} />

              {tab === 'custom' ? (
                <div className="pr-card">
                  <p>Save Report is only available for the Today / This Week / This Month tabs.</p>
                </div>
              ) : (
                <SavedReportsPanel activeTab={tab} />
              )}

              <AllowedEmailsPanel />
            </>
          )}
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}