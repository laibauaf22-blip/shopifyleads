import React, { useEffect, useRef } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import LandingPage from './pages/LandingPage.jsx';
import LeadsPage from './pages/LeadsPage.jsx';
import CustomQueryPage from './pages/CustomQueryPage.jsx';
import IndustryPage from './pages/IndustryPage.jsx';
import BlogPage from './pages/BlogPage.jsx';
import BlogPostPage from './pages/BlogPostPage.jsx';
import CompareHubPage from './pages/CompareHubPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import { INDUSTRIES } from './data/industries.js';
import AuthPage from './pages/AuthPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import ProgressReportPage from './pages/ProgressReportPage.jsx';
import SearchHistoryPage from './pages/SearchHistoryPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminHubPage from './pages/AdminHubPage.jsx';
import AdminAnalyticsPage from './pages/AdminAnalyticsPage.jsx';
import AdminUserDetailPage from './pages/AdminUserDetailPage.jsx';
import AdminPerformancePage from './pages/AdminPerformancePage.jsx';
import AdminGuestLeadsPage from './pages/AdminGuestLeadsPage.jsx';
import AdminTrafficPage from './pages/AdminTrafficPage.jsx';
import AdminMemberPerformancePage from './pages/AdminMemberPerformancePage.jsx';
import { TransitionFlashProvider } from './utils/transitionFlash.jsx';
import { getCurrentUser } from './api.js';
import { getToken, updateStoredUser, useAuthUser } from './utils/auth.js';
import { startActivityTracking } from './utils/activityTracker.js';
import { startTrafficTracking, trackPageView } from './utils/trafficTracker.js';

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
      if (!location.hash) {
        window.scrollTo(0, 0);
      }
    }
  }, [location.pathname, location.hash]);

  return null;
}

export default function App() {
  const location = useLocation();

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
        <AnimatePresence mode="wait">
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
      </TransitionFlashProvider>
    </MotionConfig>
  );
}