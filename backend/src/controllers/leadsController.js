import logger from '../utils/logger.js';
import { isAiEnrichmentEnabled } from '../config.js';
import {
  listEnrichmentSummariesForJob,
  getEnrichmentDetailForUser,
} from '../services/enrichment/enrichmentStore.js';
import { rerunEnrichment } from '../services/enrichment/enrichmentQueue.js';

// All handlers run behind requireAuth (routes/leads.js), so req.user.id is
// always the verified logged-in user. A lead that is not theirs is reported
// as "not found" — never as "forbidden" — so ids can't be probed.

// GET /api/leads/enrichment?jobId=...  -> short rows for the results table
export async function listJobEnrichments(req, res) {
  try {
    const jobId = String(req.query.jobId || '').trim();
    if (!jobId) return res.status(400).json({ error: 'jobId is required.' });
    const items = await listEnrichmentSummariesForJob(jobId, req.user.id);
    res.json({ aiEnabled: isAiEnrichmentEnabled(), items });
  } catch (err) {
    logger.error('listJobEnrichments failed:', err);
    res.status(500).json({ error: 'Could not load lead insights.' });
  }
}

// GET /api/leads/:id/enrichment  -> everything for the detail drawer
export async function getLeadEnrichment(req, res) {
  try {
    const found = await getEnrichmentDetailForUser(req.params.id, req.user.id);
    if (!found) return res.status(404).json({ error: 'Lead not found.' });
    res.json({
      aiEnabled: isAiEnrichmentEnabled(),
      lead: found.lead,
      enrichment: found.enrichment,
    });
  } catch (err) {
    logger.error('getLeadEnrichment failed:', err);
    res.status(500).json({ error: 'Could not load lead insights.' });
  }
}

// POST /api/leads/:id/enrichment/rerun  -> "Re-run" button
export async function rerunLeadEnrichment(req, res) {
  try {
    const found = await getEnrichmentDetailForUser(req.params.id, req.user.id);
    if (!found) return res.status(404).json({ error: 'Lead not found.' });

    const status = found.enrichment?.status;
    if (status === 'running' || status === 'pending') {
      return res.json({ ok: true, alreadyQueued: true, status });
    }
    const result = await rerunEnrichment(req.params.id);
    if (!result.ok) return res.status(409).json({ error: result.reason || 'Could not re-run.' });
    res.json({ ok: true, status: 'pending' });
  } catch (err) {
    logger.error('rerunLeadEnrichment failed:', err);
    res.status(500).json({ error: 'Could not re-run this lead.' });
  }
}