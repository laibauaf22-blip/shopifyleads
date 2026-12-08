import { Router } from 'express';
import { trackVisit, trackPageview, trackLeave, trackEvents } from '../controllers/trackController.js';
import { trackActivity } from '../controllers/activityController.js';
import { attachUser } from '../middleware/auth.js';

const router = Router();

// Optional — resolves req.user if a valid token is present, but never
// blocks the request either way (see middleware/auth.js#attachUser).
// Guests (no/invalid token) are tracked too, exactly like every other
// /api/track/* request — trackController.trackVisit just stores userId
// as null for them.
router.use(attachUser);

router.post('/visit', trackVisit);
// Rich traffic tracking (source, country, device, time on page, clicks) —
// feeds the admin /admin/traffic page. Public like /visit.
router.post('/pageview', trackPageview);
router.post('/leave', trackLeave);
router.post('/events', trackEvents);
// Logged-in users only (guests are ignored inside the controller).
router.post('/activity', trackActivity);

export default router;