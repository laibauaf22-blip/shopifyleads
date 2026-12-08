import { Router } from 'express';
import {
  startScrape,
  getProgress,
  getResults,
  exportResults,
  exportToGoogleSheet,
  getSheetsInfo,
  validateGoogleSheet,
  cancelScrape,
  getStats,
  getGuestUsageInfo,
} from '../controllers/scrapeController.js';
import { attachUser } from '../middleware/auth.js';
import { attachGuestIdentity } from '../middleware/guestIdentity.js';

const router = Router();

// Identifies the logged-in user (if any) from the Authorization header on
// every /api/scrape/* request, so startScrape below can tag the job with
// who ran it. Guests (no/invalid token) are left alone and pass through
// unaffected — see middleware/auth.js.
router.use(attachUser);

// Resolves (or mints, via a cookie) req.guestId for every request, whether
// or not it's authenticated. Runs after attachUser on purpose: the guest
// limit is only ever enforced when req.user is absent (see
// guestLimitService.getEffectiveLimit), but req.guestId is always set so a
// logged-out visitor's identity is stable across every /api/scrape/*
// call — start, progress, results, export, cancel.
router.use(attachGuestIdentity);

// Start a new scrape job -> { jobId }
router.post('/start', startScrape);

// Poll live progress of a job
router.get('/progress/:jobId', getProgress);

// Get full results collected so far (or final results once completed)
router.get('/results/:jobId', getResults);

// Download results as .xlsx
router.get('/export/:jobId', exportResults);

// Push results into a Google Sheet (?mode=all|numbers, optional ?sheetUrl=
// for the user's own sheet — falls back to the default .env sheet if omitted)
router.get('/export-sheet/:jobId', exportToGoogleSheet);

// Is Google Sheets configured at all, and which email to share a sheet with
router.get('/sheets-info', getSheetsInfo);

// Validate a user-pasted Google Sheet link before running an export against it
router.post('/validate-sheet', validateGoogleSheet);

// Cancel a running job
router.post('/cancel/:jobId', cancelScrape);

// Lifetime dashboard stats — total searches / leads, by source
router.get('/stats', getStats);

// Guest's current free-lead usage (guest:true + limit/used/remaining), or
// guest:false for a logged-in request. Read-only — used by the frontend to
// show "X of 10 free leads remaining" as soon as /generate loads, before
// any search is submitted.
router.get('/guest-usage', getGuestUsageInfo);

export default router;