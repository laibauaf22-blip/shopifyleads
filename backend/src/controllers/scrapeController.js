import config, { isVipEmail } from '../config.js';
import jobManager from '../jobs/jobManager.js';
import { runScrapeJob } from '../services/scrapeOrchestrator.js';
import { buildExcelBuffer } from '../services/exportService.js';
import { getEnrichmentExportMap } from '../services/enrichment/enrichmentExport.js';
import sheetsService from '../services/sheetsService.js';
import statsService from '../services/statsService.js';
import logger from '../utils/logger.js';
import { buildExportFilename, buildSheetTitle } from '../utils/labelBuilder.js';
import { validateZipCodes } from '../utils/zipValidation.js';
import leadPersistenceService from '../services/leadPersistenceService.js';
import guestLimitService from '../services/guestLimitService.js';
import guestPreviewService from '../services/guestPreviewService.js';
import queueService from '../services/queueService.js';
import leadFocusService from '../services/leadFocusService.js';
import { randomUUID } from 'crypto';

const COUNTRY_CODE_REGEX = /^\+\d{1,4}$/;

// A job that's been handed to the worker queue isn't running anywhere yet,
// so nothing is heartbeating its DB row. Keep it alive from this (web)
// process until a worker picks it up (its status leaves 'pending') — otherwise
// a job waiting behind another one would look stale and be reaped.
const QUEUED_HEARTBEAT_MS = 60 * 1000;
const QUEUED_HEARTBEAT_MAX_MS = 6 * 60 * 60 * 1000;
function keepQueuedJobAlive(jobId) {
  const startedAt = Date.now();
  const timer = setInterval(async () => {
    try {
      const fresh = await jobManager.getFreshJob(jobId);
      if (!fresh || fresh.status !== 'pending' || Date.now() - startedAt > QUEUED_HEARTBEAT_MAX_MS) {
        clearInterval(timer);
        return;
      }
      await leadPersistenceService.touchJobHeartbeat(jobId);
    } catch {
      // best-effort only
    }
  }, QUEUED_HEARTBEAT_MS);
  if (typeof timer.unref === 'function') timer.unref();
}

// Strips only the characters that could break out of an HTML tag context
// (`<`, `>`) — this is never rendered as raw HTML anywhere in the frontend
// (React escapes text nodes automatically, and no `dangerouslySetInnerHTML`
// is used), so that's all the protection this input actually needs.
//
// IMPORTANT: this deliberately does NOT use validator.escape(), which used
// to run here. escape() HTML-entity-encodes apostrophes/quotes/ampersands
// (e.g. "St. Mary's" -> "St. Mary&#x27;s"), and that mangled string was
// then sent straight into the Google/Serper/Bing search query as a quoted
// phrase — no real webpage contains the literal text "&#x27;", so any town
// or country name typed with an apostrophe, ampersand, or quote silently
// returned zero results, while the pre-selected dropdown towns (which
// happen to avoid that punctuation) worked fine. Stripping only `<`/`>`
// keeps the query text intact so typed input searches exactly as well as
// picking from the dropdown.
function sanitizeSearchText(value) {
  return value.replace(/[<>]/g, '');
}

// Shown (and enforced) whenever a VIP account (config.vipEmails —
// req.user is attached by the attachUser middleware, see routes/scrape.js)
// tries to manually export. Their leads are already written automatically
// to the shared default Google Sheet as soon as a search completes (see
// scrapeOrchestrator.js -> sheetsService.writeFinalResults), so no manual
// export path (.xlsx download, default-sheet push, or a pasted external
// sheet link) is available to them.
// Free-preview (logged-out) jobs can look at their 3 sample leads but never
// export them — export comes with an activated account.
const PREVIEW_EXPORT_BLOCKED = {
  code: 'PREVIEW_EXPORT_BLOCKED',
  error: 'Export is available on activated accounts. Please contact our sales team.',
};

const VIP_EXPORT_BLOCKED_MESSAGE =
  'Manual export is disabled. Your leads are saved automatically to the shared Google Sheet as soon as a search finishes.';

export async function startScrape(req, res) {
  // Set once this user's "one active search" slot is claimed below, so the
  // catch block can release it if something throws before the job starts.
  let claimedJobId = null;
  try {
    // --- Hard cap on concurrently-running jobs (config.maxActiveJobs) ---
    // Checked FIRST, before any validation/parsing below, so a rejected
    // request costs nothing (no job object created, no guest-limit lookup,
    // no search/scrape work queued). See config.js's maxActiveJobs comment
    // for why this exists — this is the actual enforcement point.
    const activeJobs = jobManager.countActiveJobs();
    if (activeJobs >= config.maxActiveJobs) {
      return res.status(429).json({
        error: `Too many scrape jobs are already running (${activeJobs}/${config.maxActiveJobs}). Please wait for one to finish before starting another.`,
        activeJobs,
        maxActiveJobs: config.maxActiveJobs,
      });
    }

    const { countryCode, countryName, maxPages, zipCode, zipCodes, source, productType, customQuery, rawQuery } = req.body;

    const cleanSource =
      source === 'shopify_catalog' ? 'shopify_catalog' : source === 'custom_query' ? 'custom_query' : 'google';

    if (!countryCode || !COUNTRY_CODE_REGEX.test(countryCode.trim())) {
      return res.status(400).json({ error: 'A valid "countryCode" is required in the format "+1", "+44", "+92".' });
    }
    const cleanCountryCode = countryCode.trim();
    const cleanCountryName =
      countryName && typeof countryName === 'string' ? sanitizeSearchText(countryName.trim()).slice(0, 100) : '';
    // Was capped at 20 chars, which silently truncated (and broke the exact
    // quoted-phrase match for) any typed town/city name longer than that
    // (e.g. "Rancho Santa Margarita" -> "Rancho Santa Margari"). Raised to
    // 100 to match countryName's limit — comfortably longer than any real
    // town/city name, typed or from the dropdown.
    let cleanZipCode = zipCode && typeof zipCode === 'string' ? sanitizeSearchText(zipCode.trim()).slice(0, 100) : '';

    // OPTIONAL multi-ZIP batch. If the user never adds any ZIP chips,
    // `zipCodes` is undefined/empty and the job runs exactly as it always
    // has (single search using cleanZipCode above, i.e. the Town/ZIP
    // field). If they do add ZIP codes, the job runs a separate search
    // per ZIP (see zipBatchManager.js) — up to config.maxZipCodes.
    let { zipCodes: cleanZipCodes, error: zipCodesError } = validateZipCodes(zipCodes);
    if (zipCodesError) {
      return res.status(400).json({ error: zipCodesError });
    }

    const cleanProductType =
      productType && typeof productType === 'string' ? productType.trim().slice(0, 100) : '';

    if (cleanSource === 'shopify_catalog' && !cleanProductType) {
      return res.status(400).json({ error: 'A "productType" (e.g. "Skincare") is required when source is "shopify_catalog".' });
    }

    // Custom Query page (source: "custom_query") — the user's own free-text
    // search term, used in place of the "powered by shopify" + niche phrase
    // (see searchService.js's buildQuery) and skips storeScraper.js's
    // Shopify-only gate entirely (see scrapeOrchestrator.js's
    // requireShopify). sanitizeSearchText() strips only `<`/`>` (same as
    // countryName/zipCode above) rather than HTML-entity-escaping, for the
    // same reason documented on that function: this text is sent straight
    // into a search-provider query string, not rendered as HTML.
    const cleanCustomQuery =
      customQuery && typeof customQuery === 'string' ? sanitizeSearchText(customQuery.trim()).slice(0, 150) : '';

    if (cleanSource === 'custom_query' && !cleanCustomQuery) {
      return res.status(400).json({ error: 'A "customQuery" (e.g. "dentist", "law firm") is required when source is "custom_query".' });
    }

    // OPTIONAL fully user-edited search query (the editable "Search query"
    // box). Only honoured for text-search sources (google / custom_query);
    // Shopify Catalog doesn't use a text query. `{ZIP}` is kept as-is (only
    // `<`/`>` are stripped) and replaced per ZIP in searchService.buildQuery.
    let cleanRawQuery =
      cleanSource !== 'shopify_catalog' && rawQuery && typeof rawQuery === 'string'
        ? sanitizeSearchText(rawQuery.trim()).replace(/\s+/g, ' ').slice(0, 300)
        : '';

    let pages = maxPages ? Math.max(parseInt(maxPages, 10) || 0, 1) : null;

    // --- Custom Query lead type + requested lead count ---
    // leadFocus: 'phone' (Leads for Calling) | 'email' (Leads for Email
    // Marketing) | 'mature' (Mature Leads: phone AND email). targetLeads: how
    // many leads the user asked for — scraping stops as soon as that many
    // leads matching the focus are found. Only used by Custom Query jobs;
    // every other source ignores both (null) and runs exactly as before.
    let cleanLeadFocus = null;
    let cleanTargetLeads = null;
    if (cleanSource === 'custom_query') {
      cleanLeadFocus = leadFocusService.cleanLeadFocus(req.body.leadFocus);
      cleanTargetLeads = leadFocusService.cleanTargetLeads(req.body.targetLeads);
      if (req.body.targetLeads !== undefined && req.body.targetLeads !== null && !cleanTargetLeads) {
        return res.status(400).json({
          error: `"targetLeads" must be a number between ${leadFocusService.MIN_TARGET_LEADS} and ${leadFocusService.MAX_TARGET_LEADS}.`,
        });
      }
      if (cleanTargetLeads && !cleanLeadFocus) cleanLeadFocus = 'mature';
    }

    // --- Guest 10-lead limit (see guestLimitService.js) ---
    // req.user is set by attachUser (undefined for guests). req.guestId is
    // always set by attachGuestIdentity (see routes/scrape.js) — stable
    // for this browser across searches/refreshes via the guest_id cookie.
    //
    // maxLeads is whatever the client asked for (if anything). A guest can
    // NEVER raise their own ceiling by sending a bigger number here —
    // getEffectiveLimit always clamps to their remaining allowance.
    const requestedMaxLeads = req.body.maxLeads ? parseInt(req.body.maxLeads, 10) : null;

    let effectiveLimit = null; // null = no cap (authenticated users keep normal limits)
    let guestPreview = false;
    if (!req.user && cleanSource === 'custom_query') {
      // --- Free preview for logged-out visitors (industry pages) ---
      // A guest may run a Custom Query search and gets up to 3 sample leads
      // (phone AND email both present). Everything below is forced on the
      // SERVER so a modified client can't unlock more: no Town, no ZIP
      // batch, no hand-edited raw query, a small search-page cap, and no
      // export (see exportResults / exportToGoogleSheet).
      // Free leads are one-time per visitor (cookie / device / IP). If this
      // visitor already used them — even before a page refresh — send them
      // straight to the "contact sales" popup instead of another search.
      const freeUsage = await guestLimitService.getGuestUsage(req.guestId, req.guestKeys);
      if (freeUsage.remaining <= 0) {
        return res.status(429).json({
          code: 'PREVIEW_RATE_LIMITED',
          error: "You've used your free leads. Please contact our sales team for more.",
        });
      }

      const rate = guestPreviewService.checkAndRecordPreviewSearch(req.guestId, req.ip);
      if (!rate.ok) {
        return res.status(429).json({
          code: 'PREVIEW_RATE_LIMITED',
          error: 'You have used the free preview several times. Please contact our sales team to activate your account.',
          retryAfterSeconds: rate.retryAfterSeconds,
        });
      }
      guestPreview = true;
      effectiveLimit = Math.min(guestPreviewService.GUEST_PREVIEW_LEADS, freeUsage.remaining);
      cleanZipCode = '';
      cleanZipCodes = [];
      cleanRawQuery = '';
      pages = guestPreviewService.GUEST_PREVIEW_MAX_PAGES;
    } else if (!req.user) {
      try {
        effectiveLimit = await guestLimitService.getEffectiveLimit(
          req.user,
          req.guestId,
          requestedMaxLeads,
          req.guestKeys
        );
      } catch (err) {
        if (err instanceof guestLimitService.LoginRequiredError) {
          return res.status(403).json({
            code: err.code,
            message: err.message,
            limit: err.limit,
            used: err.used,
            remaining: err.remaining,
          });
        }
        throw err;
      }
    }

    // Size the search to the requested lead count (logged-in Custom Query
    // only — the guest preview above already has its own small page cap), so
    // asking for 10 leads doesn't fetch 200 pages of search results.
    if (!guestPreview && cleanTargetLeads && !pages) {
      pages = leadFocusService.searchPagesForTarget(
        cleanTargetLeads,
        cleanLeadFocus,
        config.autoPaginationSafetyCeiling,
        cleanZipCodes.length
      );
    }
    if (guestPreview) {
      // Free preview keeps its own rules (3 leads with phone AND email).
      cleanLeadFocus = null;
      cleanTargetLeads = null;
    }

    // --- One active search per user ---
    // Enforced HERE, on the server, against the database — not just by the
    // frontend disabling its button (which only ever covered ONE browser tab,
    // and not a double-click landing before the first response came back).
    // claimJobSlot() checks for an existing active job and inserts this job's
    // DB row in a single per-user-locked transaction, so two simultaneous
    // requests can't both get through. Guests have no userId and are skipped
    // (they're already limited by guestLimitService above).
    const newJobId = randomUUID();
    if (req.user?.id) {
      const claim = await leadPersistenceService.claimJobSlot({
        jobId: newJobId,
        userId: req.user.id,
        countryCode: cleanCountryCode,
        countryName: cleanCountryName,
        zipCode: cleanZipCode,
        zipCodes: cleanZipCodes,
        customQuery: cleanCustomQuery,
        rawQuery: cleanRawQuery,
        source: cleanSource,
        productType: cleanProductType || cleanCustomQuery,
      });
      if (!claim.ok) {
        return res.status(409).json({
          code: 'JOB_ALREADY_RUNNING',
          error: 'You already have a search running. Wait for it to finish (or cancel it) before starting another.',
          activeJobId: claim.existing.id,
          activeSource: claim.existing.source,
        });
      }
      claimedJobId = newJobId;
    }

    // req.user is set by the attachUser middleware (routes/scrape.js) when
    // the request carries a valid login token — undefined for guests, in
    // which case the job simply has no user identity attached, same as
    // before this feature existed.
    const job = jobManager.createJob({
      id: newJobId,
      countryCode: cleanCountryCode,
      countryName: cleanCountryName,
      zipCode: cleanZipCode,
      zipCodes: cleanZipCodes,
      maxPages: pages,
      source: cleanSource,
      productType: cleanProductType,
      customQuery: cleanCustomQuery,
      rawQuery: cleanRawQuery,
      leadFocus: cleanLeadFocus,
      targetLeads: cleanTargetLeads,
      userId: req.user?.id || null,
      userEmail: req.user?.email || null,
      userName: req.user?.name || null,
      guestId: req.user ? null : req.guestId,
      guestKeys: req.user ? [] : req.guestKeys,
      effectiveLimit,
      guestPreview,
      guestIp: guestPreview ? req.ip : null,
      guestUserAgent: guestPreview ? req.get('user-agent') : null,
      guestPageUrl: guestPreview ? req.get('referer') : null,
    });

    // When a separate worker dyno is configured (config.scrapeQueueMode +
    // Redis — see queueService.js/worker.js), hand the job off to the
    // queue instead of running the Puppeteer scrape in THIS process, so
    // Chromium's memory never competes with this web dyno's own HTTP/
    // socket.io traffic. Falls straight back to the original in-process
    // behavior whenever the queue isn't enabled, so a deployment with no
    // worker dyno provisioned works exactly as before.
    if (queueService.isEnabled()) {
      if (job.userId) keepQueuedJobAlive(job.id);
      queueService.enqueueJob(job.id).catch((err) => {
        logger.error(`Failed to enqueue job ${job.id} for the worker — falling back to running it in-process:`, err);
        runScrapeJob(job.id).catch((runErr) => {
          logger.error(`Unhandled error in job ${job.id}:`, runErr);
        });
      });
    } else {
      runScrapeJob(job.id).catch((err) => {
        logger.error(`Unhandled error in job ${job.id}:`, err);
      });
    }

    return res.status(202).json({ jobId: job.id, status: job.status });
  } catch (err) {
    logger.error('startScrape error:', err);
    if (claimedJobId) {
      leadPersistenceService.releaseJobSlot(claimedJobId, 'Failed to start scrape job.').catch(() => {});
    }
    return res.status(500).json({ error: 'Failed to start scrape job.' });
  }
}

export async function getProgress(req, res) {
  const { jobId } = req.params;
  // Summary read (meta + results COUNT only) — this endpoint is polled every
  // ~2s per open tab and only ever needed results.length, so it must not
  // load/parse the whole results list each time (see jobManager.js).
  let job = await jobManager.getFreshJobSummary(jobId);
  if (!job) return res.status(404).json({ error: 'Job not found.' });

  // Guest-limit fields (PDF spec section 13/14) — only populated for a
  // guest job (job.guestId set). A logged-in user's job keeps guest:false
  // and everything else null/false, i.e. no restriction, same as today.
  let guestFields = {
    guest: false,
    guestLeadsUsed: null,
    guestLeadsRemaining: null,
    effectiveLimit: job.effectiveLimit,
    limitReached: false,
    requiresLogin: false,
  };

  if (job.guestId && job.guestPreview) {
    // Free preview job: no login wall, just "3 sample leads" bookkeeping.
    const previewLimit = job.effectiveLimit || guestPreviewService.GUEST_PREVIEW_LEADS;
    guestFields = {
      guest: true,
      guestPreview: true,
      previewLimit,
      guestLeadsUsed: job.resultsCount || 0,
      guestLeadsRemaining: Math.max(previewLimit - (job.resultsCount || 0), 0),
      effectiveLimit: previewLimit,
      limitReached: !!job.guestLimitReached,
      requiresLogin: false,
    };
  } else if (job.guestId) {
    try {
      const usage = await guestLimitService.getGuestUsage(job.guestId, job.guestKeys);
      guestFields = {
        guest: true,
        guestLeadsUsed: usage.used,
        guestLeadsRemaining: usage.remaining,
        effectiveLimit: job.effectiveLimit,
        limitReached: !!job.guestLimitReached || usage.remaining <= 0,
        requiresLogin: !!job.guestLimitReached || usage.remaining <= 0,
      };
    } catch (err) {
      logger.warn(`getProgress: failed to read guest usage for job ${jobId}: ${err.message}`);
    }
  }

  return res.json({
    jobId: job.id,
    status: job.status,
    countryCode: job.countryCode,
    countryName: job.countryName,
    zipCodes: job.zipCodes || [],
    source: job.source,
    leadFocus: job.leadFocus || null,
    targetLeads: job.targetLeads || null,
    progress: job.progress,
    resultsCount: job.resultsCount,
    error: job.error,
    recoveredFromDisk: !!job.recoveredFromDisk,
    ...guestFields,
  });
}

export async function getResults(req, res) {
  const { jobId } = req.params;
  let job = await jobManager.getFreshJob(jobId);
  if (!job) return res.status(404).json({ error: 'Job not found.' });

  return res.json({
    jobId: job.id,
    status: job.status,
    results: job.results,
    total: job.results.length,
    recoveredFromDisk: !!job.recoveredFromDisk,
  });
}

export async function exportResults(req, res) {
  if (isVipEmail(req.user?.email)) {
    return res.status(403).json({ error: VIP_EXPORT_BLOCKED_MESSAGE, vipBlocked: true });
  }

  const { jobId } = req.params;
  let job = await jobManager.getFreshJob(jobId);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (job.guestPreview) return res.status(403).json(PREVIEW_EXPORT_BLOCKED);

  if (!job.results.length) {
    return res.status(400).json({ error: 'No results available to export yet.' });
  }

  // ?mode=all -> export every scraped row (including "Not found" phone/email)
  // ?mode=numbers (or omitted) -> only rows with a found phone number
  const cleanMode = req.query.mode === 'all' ? 'all' : 'numbers';

  try {
    // Custom Query jobs (source: "custom_query") have no Shopify niche —
    // show the user's own typed search term in that column instead, same
    // label sheetsService.js's resolveNicheValue() shows in the live
    // Google Sheet, so the downloaded .xlsx and the Sheet always agree.
    const nicheLabel =
      job.source === 'custom_query'
        ? job.customQuery
          ? `Custom query: ${job.customQuery}`
          : ''
        : job.productType;

    // Phase 8: AI insight columns (address, owner, socials, drawbacks, pitch
    // points). Empty map -> the export is exactly as before.
    const enrichmentMap = await getEnrichmentExportMap(job.id);

    const buffer = await buildExcelBuffer(
      job.results,
      {
        enrichmentMap,
        countryName: job.countryName,
        countryCode: job.countryCode,
        town: job.zipCode,
        productType: nicheLabel,
        leadFocus: job.leadFocus || null,
      },
      buildSheetTitle(job),
      cleanMode
    );

    const filename = buildExportFilename(job, cleanMode);

    // Record this export for the Progress Report — ONLY after the buffer
    // was built successfully. recordCount matches exactly what buildExcelBuffer
    // just wrote (same mode filter). No-op if nobody is logged in.
    const exportedCount =
      cleanMode === 'all'
        ? job.results.length
        : job.results.filter((store) => store.phoneNumber && store.phoneNumber !== 'Not found').length;
    leadPersistenceService
      .recordExport({ userId: req.user?.id, jobId: job.id, destination: 'excel', recordCount: exportedCount })
      .catch(() => {});

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(Buffer.from(buffer));
  } catch (err) {
    logger.error('exportResults error:', err);
    return res.status(500).json({ error: 'Failed to generate Excel export.' });
  }
}

// Tells the frontend whether Google Sheets export is available at all, and
// (if so) which email the user needs to share their OWN sheet with, so
// their scraped leads can be written there. The email itself isn't a
// secret — it's exactly what you'd give anyone to grant them Editor access
// to a sheet — so it's safe to return here.
export function getSheetsInfo(req, res) {
  return res.json({
    enabled: sheetsService.isServiceAccountConfigured(),
    serviceAccountEmail: sheetsService.getServiceAccountEmail(),
    // Lets the frontend hide/disable the "bring your own sheet" input (and
    // the rest of the manual export menu) for the 4 VIP accounts — see
    // VIP_EXPORT_BLOCKED_MESSAGE above for why.
    isVip: isVipEmail(req.user?.email),
  });
}

// Validates a user-pasted Google Sheet link BEFORE a job runs an export
// against it — lets the frontend show "✓ Sheet connected" or a clear error
// ("share it with <email> first") right after they paste the link, instead
// of only finding out when they hit Export.
export async function validateGoogleSheet(req, res) {
  if (isVipEmail(req.user?.email)) {
    return res.status(403).json({ error: VIP_EXPORT_BLOCKED_MESSAGE, vipBlocked: true });
  }

  const { sheetUrl } = req.body || {};

  if (!sheetsService.isServiceAccountConfigured()) {
    return res.status(400).json({
      error: 'Google Sheets isn\'t configured on the server (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY).',
    });
  }

  const spreadsheetId = sheetsService.extractSpreadsheetId(sheetUrl);
  if (!spreadsheetId) {
    return res.status(400).json({ error: 'That doesn\'t look like a valid Google Sheets link.' });
  }

  const result = await sheetsService.validateSheetAccess(spreadsheetId);
  if (!result.ok) {
    const messages = {
      not_found: 'Sheet not found. Double-check the link.',
      no_access: `This app can't access that sheet yet. Share it with ${sheetsService.getServiceAccountEmail()} (Editor access), then try again.`,
      not_configured: 'Google Sheets isn\'t configured on the server.',
      invalid_url: 'That doesn\'t look like a valid Google Sheets link.',
      unknown: 'Could not verify access to that sheet. Please try again.',
    };
    return res.status(400).json({ error: messages[result.reason] || messages.unknown, reason: result.reason });
  }

  return res.json({ ok: true, spreadsheetId, title: result.title });
}

// "Export → Google sheet" button — pushes the job's current results into a
// Google Sheet, filtered by ?mode=all|numbers, same as the .xlsx export.
//
// If the request includes a `sheetUrl` (a user pasted their own sheet's
// link in the export menu), it writes there instead — as long as that
// sheet has been shared with the service account (see validateGoogleSheet
// above / getSheetsInfo for the email to share with). Otherwise it falls
// back to the single .env-configured default sheet (GOOGLE_SHEETS_ID),
// same as before.
export async function exportToGoogleSheet(req, res) {
  if (isVipEmail(req.user?.email)) {
    return res.status(403).json({ error: VIP_EXPORT_BLOCKED_MESSAGE, vipBlocked: true });
  }

  const { jobId } = req.params;
  let job = await jobManager.getFreshJob(jobId);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (job.guestPreview) return res.status(403).json(PREVIEW_EXPORT_BLOCKED);

  const rawSheetUrl = req.query.sheetUrl || req.body?.sheetUrl;

  let targetSpreadsheetId = null;
  if (rawSheetUrl) {
    if (!sheetsService.isServiceAccountConfigured()) {
      return res.status(400).json({
        error: 'Google Sheets isn\'t configured on the server (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY).',
      });
    }
    targetSpreadsheetId = sheetsService.extractSpreadsheetId(rawSheetUrl);
    if (!targetSpreadsheetId) {
      return res.status(400).json({ error: 'That doesn\'t look like a valid Google Sheets link.' });
    }
    const access = await sheetsService.validateSheetAccess(targetSpreadsheetId);
    if (!access.ok) {
      const messages = {
        not_found: 'Sheet not found. Double-check the link.',
        no_access: `This app can't access that sheet yet. Share it with ${sheetsService.getServiceAccountEmail()} (Editor access), then try again.`,
        unknown: 'Could not verify access to that sheet. Please try again.',
      };
      return res.status(400).json({ error: messages[access.reason] || messages.unknown, reason: access.reason });
    }
  } else if (!sheetsService.isEnabled()) {
    return res.status(400).json({
      error: 'Google Sheets export isn\'t configured on the server (GOOGLE_SHEETS_ID / GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY), and no sheet link was provided.',
    });
  }

  if (!job.results.length) {
    return res.status(400).json({ error: 'No results available to export yet.' });
  }

  const cleanMode = req.query.mode === 'all' ? 'all' : 'numbers';

  try {
    const result = await sheetsService.exportJobResults(job, cleanMode, targetSpreadsheetId);
    if (!result.ok && result.reason === 'no_rows') {
      return res.status(400).json({ error: 'No matching rows to export for the selected filter.' });
    }
    if (!result.ok) {
      return res.status(500).json({ error: 'Failed to export to Google Sheet.' });
    }

    // Record this export for the Progress Report — ONLY after the sheet
    // write is confirmed successful (result.ok). No-op if nobody is logged in.
    leadPersistenceService
      .recordExport({
        userId: req.user?.id,
        jobId: job.id,
        destination: 'google_sheets',
        recordCount: result.rowCount,
      })
      .catch(() => {});

    return res.json({ ok: true, rowCount: result.rowCount });
  } catch (err) {
    logger.error('exportToGoogleSheet error:', err);
    return res.status(500).json({ error: 'Failed to export to Google Sheet.' });
  }
}

export async function cancelScrape(req, res) {
  const { jobId } = req.params;
  // Forward the cancel to whichever process is actually running this job
  // (the worker dyno, when queueService.isEnabled()) — see
  // queueService.publishCancel(). Fire-and-forget: this web dyno's own
  // jobManager.cancelJob() call right below still runs unconditionally,
  // so behavior is unchanged for the normal (no separate worker) setup.
  if (queueService.isEnabled()) {
    queueService.publishCancel(jobId).catch(() => {});
  }
  let job = jobManager.cancelJob(jobId);
  // Free the user's "one active search" slot right away instead of waiting
  // for the scraping loop to notice the cancel and write its final status.
  leadPersistenceService.markJobCancelled(jobId).catch(() => {});
  if (!job) {
    // Not in the live in-memory Map — usually means the backend process
    // restarted mid-scrape (nodemon reload, crash, etc). The job's actual
    // scraping loop is gone, but a persisted copy may still exist on disk
    // with a stale "scraping" status. Load it and mark it cancelled there
    // too, so the frontend (which DOES fall back to disk for progress/
    // results) sees a final status instead of polling "scraping" forever.
    const persisted = await jobManager.loadPersistedJob(jobId);
    if (!persisted) return res.status(404).json({ error: 'Job not found.' });
    job = await jobManager.markPersistedJobCancelled(jobId, persisted);
  }
  return res.json({ jobId: job.id, status: job.status });
}

export async function getStats(req, res) {
  return res.json(await statsService.getStats());
}

// GET /api/scrape/guest-usage — lets the frontend show "X of 10 free leads
// remaining" as soon as the /generate page loads, before the guest even
// submits a search (PDF section 16/22). Purely informational: the actual
// enforcement always happens server-side in startScrape/scrapeOrchestrator,
// this endpoint just reads the same guest_usage row. Returns nulls for a
// logged-in request since the guest limit never applies to them.
export async function getGuestUsageInfo(req, res) {
  if (req.user) {
    return res.json({ guest: false, limit: null, used: null, remaining: null, requiresLogin: false });
  }
  const usage = await guestLimitService.getGuestUsage(req.guestId, req.guestKeys);
  return res.json({ guest: true, ...usage });
}

export default {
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
};