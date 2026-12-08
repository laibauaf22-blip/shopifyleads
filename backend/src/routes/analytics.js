import { Router } from 'express';
import {
  getOverview,
  getTimeseries,
  getSources,
  getSavedBreakdown,
  getRecentActivity,
  getJobDetails,
} from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Every analytics route requires a valid logged-in session — no guest
// access, and userId always comes from the verified token (req.user.id),
// never from the request itself. See middleware/auth.js#requireAuth.
router.use(requireAuth);

router.get('/overview', getOverview);
router.get('/timeseries', getTimeseries);
router.get('/sources', getSources);
router.get('/saved', getSavedBreakdown);
router.get('/recent', getRecentActivity);
router.get('/jobs/:id', getJobDetails);

export default router;