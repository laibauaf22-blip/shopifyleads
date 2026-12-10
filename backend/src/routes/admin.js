import { Router } from 'express';
import {
  getOverview,
  getTimeseries,
  getLeadsByUser,
  getLeadsByCountry,
  getQueries,
  getSerperUsage,
  getVisits,
  saveReport,
  listReports,
  deleteReport,
  downloadReport,
  getReportById,
  getUserDetail,
} from '../controllers/adminController.js';
import {
  listAllowedEmails,
  addAllowedEmail,
  removeAllowedEmail,
} from '../controllers/allowedEmailsController.js';
import { getAdminActivity, getAdminActivityTrend } from '../controllers/activityController.js';
import {
  getPerformance,
  getMemberPerformance,
  getPerformanceEntries,
  getPerformanceEntriesRange,
  savePerformanceEntries,
  exportPerformance,
} from '../controllers/performanceController.js';
import { listGuestPreviews } from '../controllers/guestPreviewAdminController.js';
import {
  getTrafficOverview,
  listTrafficSessions,
  getTrafficSession,
} from '../controllers/trafficAdminController.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

// Every admin route requires BOTH a valid logged-in session AND an email in
// config.adminEmails — see middleware/auth.js#requireAdmin. Unlike
// routes/analytics.js (requireAuth), a valid session alone is NOT enough
// here: a real, logged-in, non-admin user gets a 403, not access.
router.use(requireAdmin);

router.get('/overview', getOverview);
router.get('/timeseries', getTimeseries);
router.get('/leads-by-user', getLeadsByUser);
router.get('/leads-by-country', getLeadsByCountry);
router.get('/queries', getQueries);
router.get('/serper-usage', getSerperUsage);
router.get('/visits', getVisits);

// Free-preview searches by logged-out visitors (industry pages) + the leads they saw.
router.get('/guest-previews', listGuestPreviews);

// Traffic analytics for the admin /admin/traffic page: overview cards/charts,
// the visits (sessions) list, and one visit's full detail.
router.get('/traffic/overview', getTrafficOverview);
router.get('/traffic/sessions', listTrafficSessions);
router.get('/traffic/sessions/:id', getTrafficSession);

// Per-user drill-down — "Leads by User" rows on the dashboard link here
// (see frontend UsersComparisonBarChart.jsx) to show one user's full
// search history: what they searched, when, source, status, leads found.
router.get('/users/:userId', getUserDetail);

// Save Report feature — freeze the current daily/weekly/monthly numbers,
// list what's been saved, download one as .xlsx, or delete it.
router.post('/reports', saveReport);
router.get('/reports', listReports);
router.get('/reports/:id/download', downloadReport);
router.get('/reports/:id', getReportById);
router.delete('/reports/:id', deleteReport);

// User activity (screen time, idle/away time, tab switches, searches).
router.get('/activity', getAdminActivity);
router.get('/activity-trend', getAdminActivityTrend);

// Team Performance — the team lead types in how many leads were useful / led
// to meetings per user per day; these routes return the combined numbers +
// percentages for any date range (daily / weekly / monthly / custom).
router.get('/performance', getPerformance);
router.get('/performance/entries', getPerformanceEntries);
router.get('/performance/entries/range', getPerformanceEntriesRange);
router.put('/performance/entries', savePerformanceEntries);
router.get('/performance/export', exportPerformance);
router.get('/performance/members/:userId', getMemberPerformance);

// Allowed accounts — admin can add / remove emails that are permitted to
// sign up and log in (see services/allowedEmailService.js).
router.get('/allowed-emails', listAllowedEmails);
router.post('/allowed-emails', addAllowedEmail);
router.delete('/allowed-emails', removeAllowedEmail);

export default router;