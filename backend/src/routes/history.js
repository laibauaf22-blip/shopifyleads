import { Router } from 'express';
import { getSearchHistory, getSearchHistoryGrouped } from '../controllers/historyController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Same rule as analytics.js — search history is a logged-in-only feature,
// no guest access, userId always comes from the verified token.
router.use(requireAuth);

router.get('/', getSearchHistory);
router.get('/grouped', getSearchHistoryGrouped);

export default router;