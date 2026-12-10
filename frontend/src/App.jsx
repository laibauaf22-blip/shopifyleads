import React, { lazy, Suspense, useEffect, useRef } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import LandingPage from './pages/LandingPage.jsx';
import { INDUSTRIES } from './data/industries.js';
import { TransitionFlashProvider } from './utils/transitionFlash.jsx';
import { getCurrentUser } from './api.js';
import { getToken, updateStoredUser, useAuthUser } from './utils/auth.js';
import { startActivityTracking } from './utils/activityTracker.js';
import { startTrafficTracking, trackPageView } from './utils/trafficTracker.js';

// Every page except the homepage is loaded on demand, so a first-time visitor
// downloads only the code for the page they open.
const LeadsPage = lazy(() => import('./pages/LeadsPage.jsx'));
const CustomQueryPage = lazy(() => import('./pages/CustomQueryPage.jsx'));
const IndustryPage = lazy(() => import('./pages/IndustryPage.jsx'));
const BlogPage = lazy(() => import('./pages/BlogPage.jsx'));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage.jsx'));
const CompareHubPage = lazy(() => import('./pages/CompareHubPage.jsx'));
const ComparePage = lazy(() => import('./pages/ComparePage.jsx'));
const AnswersHubPage = lazy(() => import('./pages/AnswersHubPage.jsx'));
const AnswerPage = lazy(() => import('./pages/AnswerPage.jsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'));
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));
const ProgressReportPage = lazy(() => import('./pages/ProgressReportPage.jsx'));
const SearchHistoryPage = lazy(() => import('./pages/SearchHistoryPage.jsx'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.jsx'));
const AdminHubPage = lazy(() => import('./pages/AdminHubPage.jsx'));
const AdminAnalyticsPage = lazy(() => import('./pages/AdminAnalyticsPage.jsx'));
const AdminUserDetailPage = lazy(() => import('./pages/AdminUserDetailPage.jsx'));
const AdminPerformancePage = lazy(() => import('./pages/AdminPerformancePage.jsx'));
const AdminGuestLeadsPage = lazy(() => import('./pages/AdminGuestLeadsPage.jsx'));
const AdminTrafficPage = lazy(() => import('./pages/AdminTrafficPage.jsx'));
const AdminMemberPerformancePage = lazy(() => import('./pages/AdminMemberPerformancePage.jsx'));

// Home <-> Generate leads is an SPA route swap, not a real page load, so
// the browser keeps whatever scrollY the previous page was at — the new
// page then renders starting wherever that was (e.g. mid-page) instead of
// at the top. This resets the window scroll position back to 0 whenever
// the route (pathname) changes, except when the navigation carries a
// "#section" hash (Home/FAQs/Contact links), in which case LandingPage's
// own effect is responsible for smooth-scrolling to that section instead.
function ScrollToTop() {
  const location = useLocation();
  const prevPathname = useRef(location.pathname);

  useEffect(() => {
    if (location.pathname !== prevPathname.current) {
      prevPathname.current = location.pathname;
      // The scroll reset itself now happens in <AnimatePresence onExitComplete>
      // below (instant jump after the old page has faded out). Doing it here
      // made the old page visibly scroll from the bottom up to the top,
      // because styles.css sets `html { scroll-behavior: smooth }`.
    }
  }, [location.pathname, location.hash]);

  return null;
}

// After the homepage has loaded and the browser is idle, quietly download the
// public pages' code so clicking a link opens instantly (no blank flash).
const PREFETCH = [
  () => import('./pages/IndustryPage.jsx'),
  () => import('./pages/CustomQueryPage.jsx'),
  () => import('./pages/LeadsPage.jsx'),
  () => import('./pages/BlogPage.jsx'),
  () => import('./pages/BlogPostPage.jsx'),
  () => import('./pages/ComparePage.jsx'),
  () => import('./pages/CompareHubPage.jsx'),
  () => import('./pages/AnswersHubPage.jsx'),
  () => import('./pages/AnswerPage.jsx'),
  () => import('./pages/AuthPage.jsx'),
];

export default function App() {
  const location = useLocation();

  useEffect(() => {
    const conn = navigator.connection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) return undefined;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 2500));
    const cancel = window.cancelIdleCallback || clearTimeout;
    let i = 0;
    let handle;
    const next = () => {
      if (i >= PREFETCH.length) return;
      PREFETCH[i++]().catch(() => {});
      handle = idle(next);
    };
    handle = idle(next, { timeout: 4000 });
    return () => cancel(handle);
  }, []);

  // Traffic tracking (admin /admin/traffic page): records every page load AND
  // every SPA route change (this app never does a real full-page reload between
  // routes) with where the visitor came from, how long they stay on each page
  // and which buttons they click — see utils/trafficTracker.js. It also keeps
  // writing the plain `page_views` rows the old dashboard "visits" chart reads.
  // Fire-and-forget: a failure never affects navigation. Guests are tracked too.
  useEffect(() => startTrafficTracking(), []);
  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  // User-activity tracking (admin dashboard "User Activity" panel): while
  // someone is logged in, measures active/idle/other-tab time and tab
  // switches and sends heartbeats to /api/track/activity. Restarts cleanly
  // on login/logout (the returned cleanup flushes and closes the session).
  const authUser = useAuthUser();
  useEffect(() => {
    if (!authUser?.id) return undefined;
    return startActivityTracking();
  }, [authUser?.id]);

  // Refresh the logged-in user's stored profile from the server once on
  // load. The session in localStorage/sessionStorage is only ever written
  // at login time (see auth.js#setAuthSession) and otherwise never touches
  // the server again — so a field added to the account later (like the
  // "isAdmin" flag Header.jsx now reads, see authController.js#publicUser)
  // would stay invisible to anyone already logged in until they happened
  // to log out and back in. This pulls the current /auth/me record once
  // per app load instead, so new fields (or a name changed elsewhere)
  // show up without forcing a manual re-login. Silently does nothing for
  // guests (no token) or if the request fails (e.g. an expired token) —
  // whichever page the user's on already handles its own 401s.
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    getCurrentUser(token)
      .then(({ user }) => updateStoredUser(user))
      .catch(() => {});
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <TransitionFlashProvider>
        <ScrollToTop />
        <Suspense fallback={<div aria-hidden="true" style={{ minHeight: '100vh' }} />}>
        <AnimatePresence
          mode="wait"
          onExitComplete={() => {
            // New page is about to mount: jump straight to the top (instant,
            // not smooth) so it opens at the start. Pages reached through a
            // "#section" link scroll to that section themselves.
            if (!window.location.hash) {
              window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
            }
          }}
        >
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/generate" element={<LeadsPage />} />
            <Route path="/custom-query" element={<CustomQueryPage />} />
            {/* One route per industry in data/industries.js (/dentist-leads, ...).
                Add an industry there and its page appears here automatically. */}
            {INDUSTRIES.map((industry) => (
              <Route
                key={industry.slug}
                path={`/${industry.slug}`}
                element={<IndustryPage industry={industry} />}
              />
            ))}
            {/* Blog: listing + one page per post (data/blogPosts.js) */}
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            {/* Comparison pages: /compare + /compare/<slug> (data/comparisons.js) */}
            <Route path="/compare" element={<CompareHubPage />} />
            <Route path="/compare/:slug" element={<ComparePage />} />
            {/* Answers: /answers + /answers/<slug> (data/answers.js) */}
            <Route path="/answers" element={<AnswersHubPage />} />
            <Route path="/answers/:slug" element={<AnswerPage />} />
            {/* Contact us: standalone page, linked from the footer */}
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/progress-report" element={<ProgressReportPage />} />
            <Route path="/search-history" element={<SearchHistoryPage />} />
            <Route path="/admin" element={<AdminHubPage />} />
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
            <Route path="/admin/guest-leads" element={<AdminGuestLeadsPage />} />
            <Route path="/admin/traffic" element={<AdminTrafficPage />} />
            <Route path="/admin/users/:userId" element={<AdminUserDetailPage />} />
            <Route path="/admin/performance" element={<AdminPerformancePage />} />
            <Route path="/admin/performance/:userId" element={<AdminMemberPerformancePage />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Routes>
        </AnimatePresence>
        </Suspense>
      </TransitionFlashProvider>
    </MotionConfig>
  );
}