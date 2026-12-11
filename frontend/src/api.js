import axios from 'axios';
import { getToken } from './utils/auth.js';

// In production (built for Heroku) frontend + backend are served from the
// SAME origin (see backend/src/index.js serving frontend/dist), so we
// default to window.location.origin instead of localhost:5000. Setting
// VITE_API_URL at build time still overrides this if ever needed.
const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? window.location.origin : 'http://localhost:5000');

// Exported so socket.js can connect to the same backend origin without
// duplicating the env-var fallback logic in two places.
export const BASE_URL = API_URL;

const client = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 90000,
  // Lets the browser store/send the HttpOnly `guest_id` cookie set by the
  // backend (middleware/guestIdentity.js) even though the frontend
  // (:5173) and backend (:5000) are different origins. Without this, the
  // guest's 10-store allowance would silently reset on every request.
  withCredentials: true,
});

// Attaches the logged-in user's token (if any) to every request made with
// this client — this is what lets the backend tag a scrape job with "who
// ran this search" (see scrapeController.startScrape + middleware/auth.js)
// so their name/email show up in the Google Sheet. Guests simply have no
// token, so the header is omitted and everything behaves exactly as
// before for them.
// A random per-browser "device id", kept in localStorage and sent with every
// request as X-Device-Id. The backend uses it (together with the guest cookie
// and the visitor's IP) to remember that this device already used its free
// leads, so refreshing the page or clearing cookies can't claim them again.
const DEVICE_ID_KEY = 'sn_device_id';
function getDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
      id =
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`
        ).slice(0, 48);
      if (id.length < 16) id = id.padEnd(16, '0');
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    // storage blocked (private mode etc.) — the cookie + IP checks still apply
    return null;
  }
}

client.interceptors.request.use((requestConfig) => {
  requestConfig.headers = requestConfig.headers || {};
  const token = getToken();
  if (token) {
    requestConfig.headers.Authorization = `Bearer ${token}`;
  }
  const deviceId = getDeviceId();
  if (deviceId) {
    requestConfig.headers['X-Device-Id'] = deviceId;
  }
  return requestConfig;
});

export async function startScrape({
  countryCode,
  countryName,
  zipCode,
  zipCodes,
  maxPages,
  source,
  productType,
  customQuery,
  rawQuery,
  leadFocus,
  targetLeads,
}) {
  const { data } = await client.post('/scrape/start', {
    countryCode,
    countryName: countryName || undefined,
    zipCode: zipCode || undefined,
    // Optional — omitted entirely (undefined) when the user never adds any
    // ZIP chips, so the backend falls back to its normal single-search
    // behavior using zipCode/town above, unchanged.
    zipCodes: zipCodes && zipCodes.length ? zipCodes : undefined,
    maxPages: maxPages || undefined,
    source: source || undefined,
    productType: productType || undefined,
    // Custom Query page (source: "custom_query" — see SearchForm.jsx, mode="custom_query")
    // sends this instead of productType. Omitted for every other source,
    // same pattern as productType above.
    customQuery: customQuery || undefined,
    // Full user-edited search query from the editable preview box (optional).
    rawQuery: rawQuery || undefined,
    // Custom Query lead type ('phone' | 'email' | 'mature') and how many
    // leads the user wants — omitted for every other search.
    leadFocus: leadFocus || undefined,
    targetLeads: targetLeads || undefined,
  });
  return data;
}

// "Contact our sales team" form (guest preview popup on the industry pages).
// Delivered by the backend to the sales inbox — see backend/src/controllers/contactController.js.
export async function sendSalesInquiry(payload) {
  const { data } = await client.post('/contact/sales', payload);
  return data;
}

export async function getProgress(jobId) {
  const { data } = await client.get(`/scrape/progress/${jobId}`);
  return data;
}

export async function getResults(jobId) {
  const { data } = await client.get(`/scrape/results/${jobId}`);
  return data;
}

export async function cancelScrape(jobId) {
  const { data } = await client.post(`/scrape/cancel/${jobId}`);
  return data;
}

export async function getStats() {
  const { data } = await client.get('/scrape/stats');
  return data;
}

// Read-only snapshot of the current guest's free-lead usage
// ({ guest, limit, used, remaining, requiresLogin }) — used by LeadsPage to
// show "X of 10 free leads remaining" as soon as /generate loads, before
// any search is submitted. Returns guest:false for a logged-in request.
export async function getGuestUsage() {
  const { data } = await client.get('/scrape/guest-usage');
  return data;
}

// --- Queue (optional extra searches that start by themselves later) ---
// Same body shape as startScrape() — see components/QueuedSearchModal.jsx.
// Returns { items, hasActiveJob, cooldownEndsAt, delayMinutes, maxPending }.
export async function getQueuedSearches() {
  const { data } = await client.get('/queued-searches');
  return data;
}

export async function addQueuedSearch(values) {
  const { data } = await client.post('/queued-searches', {
    countryCode: values.countryCode,
    countryName: values.countryName || undefined,
    zipCode: values.zipCode || undefined,
    zipCodes: values.zipCodes && values.zipCodes.length ? values.zipCodes : undefined,
    source: values.source || undefined,
    productType: values.productType || undefined,
    rawQuery: values.rawQuery || undefined,
  });
  return data;
}

export async function removeQueuedSearch(id) {
  const { data } = await client.delete(`/queued-searches/${id}`);
  return data;
}

export function exportUrl(jobId, mode = 'numbers') {
  const cleanMode = mode === 'all' ? 'all' : 'numbers';
  return `${API_URL}/api/scrape/export/${jobId}?mode=${cleanMode}`;
}

export async function downloadExport(jobId, mode = 'numbers') {
  const res = await fetch(exportUrl(jobId, mode));

  if (!res.ok) {
    let message = `Export failed (HTTP ${res.status}).`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // response wasn't JSON — keep the generic message above
    }
    throw new Error(message);
  }

  const blob = await res.blob();

  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : `shopify-leads-${jobId}.xlsx`;

  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

// Whether Google Sheets export is configured on the backend at all, and
// (if so) which service-account email a user needs to share THEIR OWN
// sheet with, in order to have their leads written into it.
export async function getSheetsInfo() {
  const { data } = await client.get('/scrape/sheets-info');
  return data;
}

// Checks a user-pasted Google Sheet link right after they paste it (before
// they hit Export), so the UI can show "✓ Sheet connected" or a clear
// "share it with <email> first" error immediately.
export async function validateGoogleSheet(sheetUrl) {
  const { data } = await client.post('/scrape/validate-sheet', { sheetUrl });
  return data;
}

// sheetUrl is optional — omit it to use the app's single default sheet
// (GOOGLE_SHEETS_ID in the backend .env), or pass the user's own pasted
// Google Sheet link/ID to write there instead (must be shared with the
// service account email from getSheetsInfo() first).
export async function exportToGoogleSheet(jobId, mode = 'numbers', sheetUrl = null) {
  const cleanMode = mode === 'all' ? 'all' : 'numbers';
  const params = { mode: cleanMode };
  if (sheetUrl) params.sheetUrl = sheetUrl;
  const { data } = await client.get(`/scrape/export-sheet/${jobId}`, { params });
  return data;
}

export async function registerUser({ email, password, name }) {
  const { data } = await client.post('/auth/register', { email, password, name });
  return data; // { user, token }
}

export async function loginUser({ email, password }) {
  const { data } = await client.post('/auth/login', { email, password });
  return data; // { user, token }
}

export async function getCurrentUser(token) {
  const { data } = await client.get('/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data; // { user }
}

// Changes the logged-in user's display name — used by the header's
// "Edit name" option. Auth header is attached automatically by the
// request interceptor above, same as every other authenticated call.
export async function updateProfile({ name }) {
  const { data } = await client.patch('/auth/me', { name });
  return data; // { user }
}

// Kicks off the "forgot password" flow. Always resolves the same way
// whether or not the email is registered (the backend never reveals that),
// so ForgotPasswordPage should show one generic "check your email" message
// either way. `devResetUrl` only comes back in local/dev, where there's no
// real email service wired up yet — see authController.forgotPassword.
export async function requestPasswordReset(email) {
  const { data } = await client.post('/auth/forgot-password', { email });
  return data; // { message, devResetUrl? }
}

export async function resetPassword({ token, password }) {
  const { data } = await client.post('/auth/reset-password', { token, password });
  return data; // { message }
}

// --- Progress Report analytics (all require a logged-in session; the auth
// interceptor above attaches the token automatically) ---

// range: 'today' | 'week' | 'month'
export async function getAnalyticsOverview(range = 'today') {
  const { data } = await client.get('/analytics/overview', { params: { range } });
  return data;
}

// range: 'day' | 'week' | 'month'
export async function getAnalyticsTimeseries(range = 'day') {
  const { data } = await client.get('/analytics/timeseries', { params: { range } });
  return data;
}

// Custom [start, end] window — used by the Progress Report page to fetch
// the *previous* equal-length period (e.g. the 30 days before the current
// 30-day range) so it can show "+18.6% vs last month"-style trend deltas.
// The backend's resolveRange() already accepts start/end query params and
// prefers them over `range` when both are valid dates (see
// backend/src/controllers/analyticsController.js), so no backend change
// is needed here.
export async function getAnalyticsOverviewCustom(start, end) {
  const { data } = await client.get('/analytics/overview', {
    params: { start: start.toISOString(), end: end.toISOString() },
  });
  return data;
}

export async function getAnalyticsSources(range = 'today') {
  const { data } = await client.get('/analytics/sources', { params: { range } });
  return data;
}

export async function getAnalyticsSaved(range = 'today') {
  const { data } = await client.get('/analytics/saved', { params: { range } });
  return data;
}

export async function getAnalyticsRecent(limit = 20) {
  const { data } = await client.get('/analytics/recent', { params: { limit } });
  return data;
}

// Details of ONE search (the query the user entered + a green/red result for
// every ZIP). Used by the Progress Report's click-a-row detail popup.
export async function getAnalyticsJobDetails(jobId) {
  const { data } = await client.get(`/analytics/jobs/${encodeURIComponent(jobId)}`);
  return data;
}

// --- AI lead insights (Phase 7; all require a logged-in session) ---
// Short enrichment rows for every Mature lead of a job -> { aiEnabled, items }
export async function getJobEnrichments(jobId) {
  const { data } = await client.get('/leads/enrichment', { params: { jobId } });
  return data;
}

// Everything found for ONE lead (drawer) -> { aiEnabled, lead, enrichment }
export async function getLeadEnrichment(leadId) {
  const { data } = await client.get(`/leads/${encodeURIComponent(leadId)}/enrichment`);
  return data;
}

// "Re-run" button: analyze this lead again
export async function rerunLeadEnrichment(leadId) {
  const { data } = await client.post(`/leads/${encodeURIComponent(leadId)}/enrichment/rerun`);
  return data;
}

// --- Search History (all require a logged-in session) ---
// range: 'day' | 'week' | 'month' | 'year' | 'all'
// Returns { range, page, limit, total, totalPages, jobs }
export async function getSearchHistory(range = 'all', page = 1, limit = 20) {
  const { data } = await client.get('/history', { params: { range, page, limit } });
  return data;
}

// Optional grouped/bucketed counts — groupBy: 'day' | 'month' | 'year'
export async function getSearchHistoryGrouped(groupBy = 'day') {
  const { data } = await client.get('/history/grouped', { params: { groupBy } });
  return data;
}

// --- Site-visit tracking (Phase 3) ---
// Fire-and-forget: called from App.jsx on every page load / route change.
// Never awaited by the caller and never throws — a tracking failure must
// never be visible to the visitor. Guests are tracked too (no auth
// header required; the backend simply stores userId: null for them — see
// backend/src/controllers/trackController.js).
export async function trackVisit(path) {
  try {
    await client.post('/track/visit', { path });
  } catch {
    // Silently ignore — this is best-effort analytics, not a user-facing
    // feature. A failed beacon should never surface an error anywhere.
  }
}

// --- Admin dashboard (all require a logged-in session AND an admin email
// — the backend returns 403 for anyone else; see
// backend/middleware/auth.js#requireAdmin + backend/routes/admin.js).
// AdminDashboardPage.jsx uses a failed call here (401/403) as its own
// "you're not allowed here" signal instead of keeping a separate copy of
// the admin email list in frontend code.

// range: 'today' | 'week' | 'month'. Pass customRange = { start, end }
// (ISO strings) to override range with an admin-picked custom window —
// every admin endpoint below already accepts ?start=&end= on the backend.
function rangeParams(range, customRange) {
  if (customRange?.start && customRange?.end) {
    return { start: customRange.start, end: customRange.end };
  }
  return { range };
}

export async function getAdminOverview(range = 'today', customRange = null) {
  const { data } = await client.get('/admin/overview', { params: rangeParams(range, customRange) });
  return data;
}

// range: 'day' | 'week' | 'month'
export async function getAdminTimeseries(range = 'day', customRange = null) {
  const { data } = await client.get('/admin/timeseries', { params: rangeParams(range, customRange) });
  return data;
}

export async function getAdminLeadsByUser(range = 'today', customRange = null) {
  const { data } = await client.get('/admin/leads-by-user', { params: rangeParams(range, customRange) });
  return data;
}

export async function getAdminLeadsByCountry(range = 'today', customRange = null) {
  const { data } = await client.get('/admin/leads-by-country', { params: rangeParams(range, customRange) });
  return data;
}

export async function getAdminQueries(range = 'today', limit = 100, customRange = null) {
  const { data } = await client.get('/admin/queries', { params: { ...rangeParams(range, customRange), limit } });
  return data;
}

export async function getAdminSerperUsage() {
  const { data } = await client.get('/admin/serper-usage');
  return data;
}

// Per-user drill-down (Leads by User -> click a name) — one user's full
// search history, paginated. range: 'day' | 'week' | 'month' | 'year' | 'all'.
// Returns { user, range, page, limit, total, totalPages, summary, jobs }.
export async function getAdminUserDetail(userId, range = 'all', page = 1, limit = 20) {
  const { data } = await client.get(`/admin/users/${userId}`, { params: { range, page, limit } });
  return data;
}

// Free-preview searches by LOGGED-OUT visitors (industry pages) + the sample leads they saw.
// range: 'day' | 'week' | 'month' | 'year' | 'all'. Returns { total, totalPages, summary, searches }.
export async function getAdminGuestPreviews({ range = 'all', q = '', page = 1, limit = 20 } = {}) {
  const { data } = await client.get('/admin/guest-previews', { params: { range, q: q || undefined, page, limit } });
  return data;
}

// range: 'day' | 'week' | 'month'
export async function getAdminVisits(range = 'day') {
  const { data } = await client.get('/admin/visits', { params: { range } });
  return data;
}

// --- Admin "Save Report" feature ---
// period: 'day' | 'week' | 'month'
export async function saveAdminReport(period = 'day') {
  const { data } = await client.post('/admin/reports', { period });
  return data;
}

export async function getSavedAdminReports() {
  const { data } = await client.get('/admin/reports');
  return data;
}

// Full detail (whole summary JSON) for one saved report — used to build
// the client-side PDF, which needs the actual leads-by-user/country/
// queries numbers, not just the lightweight totals the list view shows.
export async function getAdminReportDetail(id) {
  const { data } = await client.get(`/admin/reports/${id}`);
  return data.report;
}

export async function deleteAdminReport(id) {
  const { data } = await client.delete(`/admin/reports/${id}`);
  return data;
}

// Downloads through the authenticated axios client (responseType: 'blob')
// rather than a plain fetch, since — unlike the guest-friendly leads
// export — this endpoint is admin-only and needs the Bearer token the
// request interceptor above attaches to every `client` call.
export async function downloadAdminReport(id, fallbackFilename = 'report.xlsx') {
  const res = await client.get(`/admin/reports/${id}/download`, { responseType: 'blob' });

  const disposition = res.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : fallbackFilename;

  const blobUrl = window.URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

// --- Admin "User Activity" (screen time / idle / tab switches per user) ---
export async function getAdminActivity(range = 'today', customRange = null) {
  const { data } = await client.get('/admin/activity', { params: rangeParams(range, customRange) });
  return data;
}

// granularity: 'day' | 'week' | 'month'
export async function getAdminActivityTrend(granularity = 'day') {
  const { data } = await client.get('/admin/activity-trend', { params: { granularity } });
  return data;
}

// --- Admin "Team Performance" (useful leads / meetings entered by the team
// lead, combined with the system's own lead counts) ---
// from / to are plain calendar days, 'YYYY-MM-DD' (Pakistan time).
export async function getAdminPerformance(from, to) {
  const { data } = await client.get('/admin/performance', { params: { from, to } });
  return data;
}

export async function getAdminMemberPerformance(userId, from, to) {
  const { data } = await client.get(`/admin/performance/members/${userId}`, { params: { from, to } });
  return data;
}

export async function getAdminPerformanceEntries(date) {
  const { data } = await client.get('/admin/performance/entries', { params: { date } });
  return data;
}

// Day-by-day entries for a whole week / month / custom range (Analytics page, "View data" tab).
export async function getAdminPerformanceEntriesRange(from, to) {
  const { data } = await client.get('/admin/performance/entries/range', { params: { from, to } });
  return data;
}

// entries: [{ userId, usefulLeads, meetings, note }]
export async function saveAdminPerformanceEntries(date, entries) {
  const { data } = await client.put('/admin/performance/entries', { date, entries });
  return data;
}

export async function downloadAdminPerformance(from, to) {
  const res = await client.get('/admin/performance/export', { params: { from, to }, responseType: 'blob' });
  const disposition = res.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : `team-performance_${from}_to_${to}.xlsx`;
  const blobUrl = window.URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

// --- Admin "Allowed Accounts" (who can sign up / log in) ---
export async function getAllowedEmails() {
  const { data } = await client.get('/admin/allowed-emails');
  return data.rows || [];
}

export async function addAllowedEmail(email) {
  const { data } = await client.post('/admin/allowed-emails', { email });
  return data;
}

export async function removeAllowedEmail(email) {
  const { data } = await client.delete('/admin/allowed-emails', { data: { email } });
  return data;
}

export default {
  startScrape,
  getProgress,
  getResults,
  cancelScrape,
  exportUrl,
  downloadExport,
  exportToGoogleSheet,
  getSheetsInfo,
  validateGoogleSheet,
  getStats,
  getQueuedSearches,
  addQueuedSearch,
  removeQueuedSearch,
  BASE_URL,
  registerUser,
  loginUser,
  getCurrentUser,
  updateProfile,
  requestPasswordReset,
  resetPassword,
  getAnalyticsOverview,
  getAnalyticsOverviewCustom,
  getAnalyticsTimeseries,
  getAnalyticsSources,
  getAnalyticsSaved,
  getAnalyticsRecent,
  getAnalyticsJobDetails,
  getJobEnrichments,
  getLeadEnrichment,
  rerunLeadEnrichment,
  getSearchHistory,
  getSearchHistoryGrouped,
  trackVisit,
  getAdminOverview,
  getAdminTimeseries,
  getAdminLeadsByUser,
  getAdminLeadsByCountry,
  getAdminQueries,
  getAdminSerperUsage,
  getAdminUserDetail,
  getAdminVisits,
  saveAdminReport,
  getSavedAdminReports,
  getAdminReportDetail,
  deleteAdminReport,
  downloadAdminReport,
  getAdminActivity,
  getAdminActivityTrend,
  getAllowedEmails,
  addAllowedEmail,
  removeAllowedEmail,
  getAdminPerformance,
  getAdminMemberPerformance,
  getAdminPerformanceEntries,
  getAdminPerformanceEntriesRange,
  saveAdminPerformanceEntries,
  downloadAdminPerformance,
};