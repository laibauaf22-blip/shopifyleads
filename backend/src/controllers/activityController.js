import logger from '../utils/logger.js';
import { recordActivity, getActivityReport, getActivityTrend } from '../services/activityService.js';

// POST /api/track/activity — called by the browser's activity tracker
// (frontend/src/utils/activityTracker.js). Only logged-in users are
// tracked (req.user is set by attachUser). Fire-and-forget: never fails a
// request over analytics, always answers 204.
export async function trackActivity(req, res) {
  try {
    if (req.user?.id) {
      await recordActivity(req.user.id, req.body || {});
    }
  } catch (err) {
    logger.error('trackActivity error:', err);
  }
  return res.status(204).end();
}

// Same range rules as the other admin endpoints (adminController.js) so the
// numbers line up with the rest of the dashboard.
function resolveRange(query) {
  const now = new Date();
  const range = query.range || 'today';

  if (query.start && query.end) {
    const start = new Date(query.start);
    const end = new Date(query.end);
    if (!isNaN(start) && !isNaN(end)) return { start, end };
  }
  if (range === 'week') return { start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: now };
  if (range === 'month') {
    return { start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), end: now };
  }
  if (range === '30d') return { start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), end: now };
  return { start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())), end: now };
}

// GET /api/admin/activity?range=today|week|month  (or ?start=&end=)
export async function getAdminActivity(req, res) {
  try {
    const { start, end } = resolveRange(req.query);
    const report = await getActivityReport(start, end);
    return res.json({ ...report, rangeStart: start, rangeEnd: end });
  } catch (err) {
    logger.error('getAdminActivity error:', err);
    return res.status(500).json({ error: 'Failed to load user activity.' });
  }
}

// GET /api/admin/activity-trend?granularity=day|week|month
export async function getAdminActivityTrend(req, res) {
  try {
    const g = req.query.granularity;
    const granularity = g === 'week' || g === 'month' ? g : 'day';
    return res.json(await getActivityTrend(granularity));
  } catch (err) {
    logger.error('getAdminActivityTrend error:', err);
    return res.status(500).json({ error: 'Failed to load screen time trend.' });
  }
}

export default { trackActivity, getAdminActivity, getAdminActivityTrend };