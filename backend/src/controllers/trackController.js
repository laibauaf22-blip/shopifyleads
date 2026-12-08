import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';
import {
  isValidId,
  allowVisitor,
  recordPageView,
  recordLeave,
  recordEvents,
} from '../services/trafficService.js';

/**
 * Site-visit tracking (Phase 3 — Option B). Called by the frontend's
 * fire-and-forget POST /api/track/visit on every page load / route change
 * (see frontend/src/App.jsx). Deliberately tiny and defensive:
 *  - Never requires auth — guests are counted too (userId simply null).
 *  - Never throws a real error back to the visitor: a tracking failure
 *    must never surface as a broken page, so any DB error is logged and
 *    swallowed, always resolving 204.
 *  - `path` is trusted input from the browser, so it's capped in length
 *    before being persisted (belt-and-suspenders against someone posting
 *    an absurdly long string).
 */
export async function trackVisit(req, res) {
  try {
    const rawPath = req.body && typeof req.body.path === 'string' ? req.body.path : '';
    const path = rawPath.trim().slice(0, 500) || '/';

    await prisma.pageView.create({
      data: {
        path,
        // req.user is only set when attachUser (routes/track.js) verified a
        // real token — guests simply get userId: null, still counted.
        userId: req.user?.id || null,
      },
    });

    return res.status(204).end();
  } catch (err) {
    logger.error('trackVisit error:', err);
    // Fire-and-forget analytics — never fail the request over this.
    return res.status(204).end();
  }
}

/**
 * Rich traffic tracking (admin "Traffic" page). Same philosophy as trackVisit:
 * public, fire-and-forget, never fails the visitor — always answers 204.
 *
 *   POST /api/track/pageview  { visitorId, sessionId, pageViewId, path, referrer?, utmSource?, utmMedium?, utmCampaign? }
 *   POST /api/track/leave     { sessionId, pageViewId, durationSec }   (cumulative seconds on that page)
 *   POST /api/track/events    { visitorId, sessionId, events: [{ type, label, path }] }
 */
function guard(handler, needs) {
  return async (req, res) => {
    try {
      const b = req.body || {};
      const ok = needs.every((k) => isValidId(b[k]));
      if (ok && allowVisitor(b.visitorId || b.sessionId)) {
        await handler(req, b);
      }
    } catch (err) {
      logger.error('traffic track error:', err);
    }
    return res.status(204).end();
  };
}

export const trackPageview = guard(recordPageView, ['visitorId', 'sessionId', 'pageViewId']);
export const trackLeave = guard(recordLeave, ['sessionId', 'pageViewId']);
export const trackEvents = guard(recordEvents, ['visitorId', 'sessionId']);

export default { trackVisit, trackPageview, trackLeave, trackEvents };