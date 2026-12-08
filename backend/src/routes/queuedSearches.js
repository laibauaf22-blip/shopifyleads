import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  addQueuedSearch,
  removeQueuedSearch,
  listQueuedSearches,
} from '../services/queuedSearchService.js';
import logger from '../utils/logger.js';

const router = Router();

// Every queue endpoint needs a logged-in, allowed user — a queued search is
// always tied to an account (it runs later, when nobody may be on the page).
router.use(requireAuth);

// GET /api/queued-searches -> { items, hasActiveJob, cooldownEndsAt, delayMinutes, maxPending }
router.get('/', async (req, res) => {
  try {
    return res.json(await listQueuedSearches(req.user));
  } catch (err) {
    logger.error('listQueuedSearches error:', err);
    return res.status(500).json({ error: 'Could not load the queue.' });
  }
});

// POST /api/queued-searches  (same body as /api/scrape/start)
router.post('/', async (req, res) => {
  try {
    const result = await addQueuedSearch(req.user, req.body);
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.status(201).json({ ok: true, id: result.item.id });
  } catch (err) {
    logger.error('addQueuedSearch error:', err);
    return res.status(500).json({ error: 'Could not add this search to the queue.' });
  }
});

// DELETE /api/queued-searches/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await removeQueuedSearch(req.user, req.params.id);
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.json({ ok: true });
  } catch (err) {
    logger.error('removeQueuedSearch error:', err);
    return res.status(500).json({ error: 'Could not remove this search.' });
  }
});

export default router;