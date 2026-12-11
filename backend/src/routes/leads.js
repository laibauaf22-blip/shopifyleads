import { Router } from 'express';
import { listJobEnrichments, getLeadEnrichment, rerunLeadEnrichment } from '../controllers/leadsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// AI lead insights (Phase 7). Logged-in users only; the user id always comes
// from the verified token and every query is scoped to it.
router.use(requireAuth);

// Short rows for the results table: /api/leads/enrichment?jobId=<id>
router.get('/enrichment', listJobEnrichments);

// Full detail for the drawer + the Re-run button
router.get('/:id/enrichment', getLeadEnrichment);
router.post('/:id/enrichment/rerun', rerunLeadEnrichment);

export default router;