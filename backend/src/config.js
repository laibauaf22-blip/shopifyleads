import dotenv from 'dotenv';
dotenv.config();

// Heroku always sets DYNO. Used to pick safer defaults automatically on a
// memory-constrained dyno without touching env vars every deploy — still
// fully overridable via STORE_CONCURRENCY / MAX_PAGES_PER_BROWSER.
const isHeroku = !!process.env.DYNO;

// Hard safety-cap helper for concurrency-style env vars. Unlike a plain
// parseInt(process.env.X || fallback), this CLAMPS the resolved value into
// [min, max] no matter what — so a bad/too-high value set on Heroku (e.g.
// GLOBAL_STORE_CONCURRENCY=9) can never slip through and blow past the
// memory budget this app was tuned for. When min === max, the option is
// effectively hardcoded and the env var can only ever be ignored-if-unsafe,
// never actually raise the real ceiling — that's intentional for the
// store-concurrency knobs below, which is exactly what caused an R14/R15
// crash previously (an env var override of 9 was honored with no clamp).
function boundedInt(rawValue, fallback, { min, max } = {}) {
  let value = parseInt(rawValue, 10);
  if (!Number.isFinite(value)) value = fallback;
  if (typeof min === 'number' && value < min) value = min;
  if (typeof max === 'number' && value > max) value = max;
  return value;
}

// Cleans a Gemini model name from .env. Guards against the common copy-paste
// mistake "GEMINI_MODEL=GEMINI_MODEL=gemini-3.1-flash-lite" (the key repeated
// inside the value) and stray quotes/spaces, so a typo in .env can't silently
// send requests to a model name that doesn't exist.
function cleanModelName(rawValue) {
  return String(rawValue || '')
    .trim()
    .replace(/^(GEMINI_MODEL\s*=\s*)+/i, '')
    .replace(/^["']|["']$/g, '')
    .trim();
}

const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  // Comma-separated list allowed, e.g. "http://localhost:5173,http://localhost:5174"
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  // Search step now uses Serper.dev (Google-results API) as the primary
  // search provider — see services/searchService.js. Google CSE and Bing are
  // kept as optional fallback providers if their keys are also configured.
  serperApiKey: process.env.SERPER_API_KEY || '',
  // --- Serper.dev multi-key rotation (optional) ---
  // SERPER_API_KEYS accepts ANY number of comma-separated keys — 1, 3, 7,
  // 10, however many you have, no code change needed either way. Falls
  // back to the single SERPER_API_KEY var above if SERPER_API_KEYS isn't
  // set, so existing single-key deployments keep working unchanged.
  // Rotation itself (which key is "active" right now, and when to move to
  // the next one) is handled by services/serperKeyManager.js.
  serperApiKeys: (process.env.SERPER_API_KEYS || process.env.SERPER_API_KEY || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean),
  // Known credit allotment per key — Serper's free trial is 2500 credits;
  // override via SERPER_KEY_CREDIT_LIMIT if any of your keys are on a paid
  // plan with a different allotment (all keys share this same number).
  serperKeyCreditLimit: parseInt(process.env.SERPER_KEY_CREDIT_LIMIT || '2500', 10),
  // Fraction of that allotment at which a key is retired in favor of the
  // next one in the list — default 0.95 means "switch once 95% of a key's
  // credits have been used", leaving a small buffer before it actually
  // hits zero and starts erroring.
  serperKeySwitchThreshold: parseFloat(process.env.SERPER_KEY_SWITCH_THRESHOLD || '0.95'),
  googleApiKey: process.env.GOOGLE_API_KEY || '',
  googleCseId: process.env.GOOGLE_CSE_ID || '',
  bingApiKey: process.env.BING_API_KEY || '',

  // --- Shopify Global Catalog (optional second lead source) ---
  shopifyCatalogEndpoint: process.env.SHOPIFY_CATALOG_ENDPOINT || 'https://catalog.shopify.com/api/ucp/mcp',
  shopifyTokenEndpoint: process.env.SHOPIFY_TOKEN_ENDPOINT || 'https://api.shopify.com/auth/access_token',
  shopifyAgentProfile: process.env.SHOPIFY_AGENT_PROFILE || '',
  shopifyClientId: process.env.SHOPIFY_CLIENT_ID || '',
  shopifyClientSecret: process.env.SHOPIFY_CLIENT_SECRET || '',
  shopifyUcpVersion: process.env.SHOPIFY_UCP_VERSION || '2026-04-08',
  // Shopify documents a max pagination depth of 1000 results per query, in
  // pages of up to 50 — see the "Pagination and large searches" section of
  // the Global Catalog guide.
  shopifyCatalogPageSize: 50,
  shopifyCatalogMaxResultsPerQuery: 1000,

  // --- ZIP code batch search (optional — see services/zipBatchManager.js) ---
  // Lets a user supply MULTIPLE ZIP codes (up to maxZipCodes) in one search
  // instead of the single Town/ZIP field. Purely additive: if a job has no
  // zipCodes[] array, everything behaves exactly as before (single search
  // using job.zipCode as the town/ZIP term).
  zipBatchEnabled: (process.env.ZIP_BATCH_ENABLED || 'true') === 'true',
  maxZipCodes: parseInt(process.env.MAX_ZIP_CODES || '50', 10),
  // How many ZIP codes are searched (discovery stage only) at the same
  // time. Deliberately separate from storeConcurrency below, which still
  // governs the actual per-store scraping pool once all ZIP searches are
  // merged — so batching 10 ZIPs never multiplies store-level load by 10.
  zipConcurrency: parseInt(process.env.ZIP_CONCURRENCY || '3', 10),
  zipTimeoutMs: parseInt(process.env.ZIP_TIMEOUT_MS || '60000', 10),

  maxGooglePages: parseInt(process.env.MAX_GOOGLE_PAGES || '5', 10),
  // Safety ceiling only — prevents a runaway loop if a provider keeps
  // returning "new" junk pages forever. Real pagination normally stops much
  // earlier via the "no new results" / provider-error checks in searchService.js.
  autoPaginationSafetyCeiling: parseInt(process.env.AUTO_PAGINATION_SAFETY_CEILING || '200', 10),
  // HARD-CAPPED to 1 via boundedInt's min===max clamp — this used to be
  // "default 1 on Heroku / 3 elsewhere, freely overridable via
  // STORE_CONCURRENCY". That freedom is exactly what caused the previous
  // R14/R15 crash: STORE_CONCURRENCY (and its cross-job cousin
  // GLOBAL_STORE_CONCURRENCY below) got set to 9 in Heroku config vars,
  // and nothing in code stopped it. Now the env var can still be set to
  // anything, but boundedInt() clamps it back to 1 no matter what — so a
  // misconfigured env var can never again raise real store concurrency
  // above what a single dyno can safely hold.
  storeConcurrency: boundedInt(process.env.STORE_CONCURRENCY, 1, { min: 1, max: 1 }),

  // --- Per-store process isolation (fixes gradual Node-heap RAM creep) ---
  // When on, each store is scraped inside its own short-lived forked child
  // process (see services/isolatedStoreWorker.js -> workers/storeWorker.js)
  // instead of calling storeScraper.scrapeStore() inline in this long-lived
  // process. Cheerio DOMs, raw HTML strings, and regex temporaries for that
  // one store are released by the OS the instant the child exits, so they
  // never accumulate in this process's own V8 heap over a long job — the
  // browser-recycling watchdog in browserPool.js only manages Chromium's
  // own footprint, never this process's heap, so this is the other half of
  // the fix. Default ON; set STORE_WORKER_MODE=false to fall back to the
  // old inline behavior (e.g. for local debugging with a debugger attached
  // to the main process).
  storeWorkerMode: (process.env.STORE_WORKER_MODE || 'true') === 'true',
  // Hard V8 old-space cap for each forked store worker. 128MB is enough for
  // one store's HTML/Cheerio/regex work; keeps a single unusually heavy
  // page from ballooning instead of crashing just that one store (which is
  // already retried/skipped by the caller).
  storeWorkerHeapMb: parseInt(process.env.STORE_WORKER_HEAP_MB || '128', 10),
  // Kill a stuck store worker (hung request, wedged Puppeteer fallback,
  // etc.) after this long so one bad URL can never stall a whole job.
  storeWorkerTimeoutMs: parseInt(process.env.STORE_WORKER_TIMEOUT_MS || '120000', 10),

  // --- Global (cross-job) store-scraping concurrency cap ---
  // storeConcurrency above only ever governed a Bottleneck limiter INSIDE
  // storeScraper.js — fine while every store ran inline in this one
  // process, but with storeWorkerMode on (default), each store now runs in
  // its OWN forked child process, which loads a brand-new, un-shared
  // instance of that limiter. It can no longer see or limit anything
  // across jobs. Nothing in scrapeOrchestrator.js's per-job task queue was
  // itself shared across jobs either (a fresh pLimit() was created inside
  // every runScrapeJob() call) — so N jobs running at once could each
  // independently launch up to storeConcurrency forked workers, with no
  // ceiling on the TOTAL across all of them.
  // globalStoreConcurrency is a single, module-level limit that
  // scrapeOrchestrator.js now applies across every job in this process, no
  // matter how many are running at once. Reads GLOBAL_STORE_CONCURRENCY
  // first (already present in some deployments' .env, previously unused by
  // any code), falling back to storeConcurrency.
  //
  // HARD-CAPPED to 1 via boundedInt's min===max clamp. This is the actual
  // knob that got set to GLOBAL_STORE_CONCURRENCY=9 and caused the R14/R15
  // crash — scrapeOrchestrator.js's module-level globalStoreLimit honored
  // whatever this resolved to, with no ceiling of its own. The env var can
  // still be set (and is still read first, same precedence as before), but
  // boundedInt() now clamps the resolved value back to 1 regardless, so a
  // future bad env var can never again raise real cross-job store
  // concurrency above what a single dyno can safely hold.
  globalStoreConcurrency: boundedInt(
    process.env.GLOBAL_STORE_CONCURRENCY || process.env.STORE_CONCURRENCY,
    1,
    { min: 1, max: 1 }
  ),

  // --- Puppeteer/Chromium fallback — OFF by default -----------------------
  // Chromium is the single biggest RAM cost in this whole app (~150-250MB
  // per shared-browser instance once launched, on top of Node's own
  // baseline). Previously fetchHtmlWithPuppeteer() (storeScraper.js) was
  // always reachable — any axios failure, thin/JS-rendered page, or missing
  // phone evidence would silently launch the shared browser (see
  // browserPool.js) the first time it was needed, with no way to keep a
  // dyno 100% Chromium-free even if that's what its memory budget required.
  // With this OFF (default), storeScraper.js's fetchHtmlWithPuppeteer()
  // short-circuits immediately — no browser is ever launched, and every
  // store is scraped with axios + Cheerio only, which is dramatically
  // lighter on memory. A store that genuinely needs JS rendering to reveal
  // its phone/email is simply skipped for that field, same as any other
  // "Not found" case, rather than the whole dyno paying Chromium's
  // footprint on the OFF CHANCE some store needs it. Set
  // BROWSER_FALLBACK_ENABLED=true to restore the old always-available
  // Puppeteer fallback behavior.
  browserFallbackEnabled: (process.env.BROWSER_FALLBACK_ENABLED || 'false') === 'true',

  // --- Cross-request active-job cap (429 when too many jobs are running) ---
  // storeConcurrency/globalStoreConcurrency above only ever limit how many
  // STORES are scraped in parallel WITHIN and ACROSS already-running jobs —
  // nothing previously stopped a 4th, 5th, 6th... job from being ACCEPTED
  // and started in the first place, each one spinning up its own set of
  // forked store workers (see storeWorkerMode above) and its own share of
  // globalStoreLimit's queue. On a memory-constrained dyno, simply queueing
  // unlimited accepted jobs behind the concurrency limiter still means
  // unlimited forked child processes and unlimited job-tracking state
  // (progress objects, results arrays, Socket.io rooms) building up in this
  // process's memory over time.
  // HARD-CAPPED to 3 via boundedInt's min/max clamp (same pattern as
  // storeConcurrency/globalStoreConcurrency above) — scrapeController.js's
  // startScrape() rejects a new job with HTTP 429 once
  // jobManager.countActiveJobs() (jobs with status pending/searching/
  // scraping) is already at or above this. The env var can still be set,
  // but it can never be raised past 3 no matter what MAX_ACTIVE_JOBS is
  // set to.
  maxActiveJobs: boundedInt(process.env.MAX_ACTIVE_JOBS, 3, { min: 1, max: 3 }),

  // Separate, tighter cap that applies ONLY to Puppeteer calls (see
  // storeScraper.js's puppeteerLimiter). storeConcurrency above can be
  // raised freely for axios-only stores since those are cheap; Puppeteer
  // tabs are the expensive part (~150-250MB of RAM each), so they get
  // their own independent ceiling that multiple users' concurrent jobs
  // ALL share — i.e. across the whole app, never more than
  // puppeteerConcurrency Chromium tabs are open at once, no matter how
  // many users/jobs are running. Default 1 on Heroku — a single 512MB
  // Basic/Standard-1X dyno was still hitting R14/R15 with the old default
  // of 2, because 2 concurrent Chromium tabs (each ~150-250MB) plus Node's
  // own baseline (~100-150MB) leaves almost no headroom before the memory
  // watchdog in browserPool.js even gets a chance to react. Default 3
  // everywhere else (Vercel/local, where memory is less constrained or
  // the dyno-wide cgroup limit doesn't apply). Override with
  // PUPPETEER_CONCURRENCY if your dyno size can safely hold more.
  puppeteerConcurrency: parseInt(process.env.PUPPETEER_CONCURRENCY || (isHeroku ? '1' : '3'), 10),
  // BACKSTOP ONLY as of the RSS-based watchdog in browserPool.js
  // (memoryRecycleThresholdMb below is now the primary recycle trigger) —
  // this still fires if the RSS check itself can't run for some reason.
  // Lowered on Heroku (15, was 20) since recycling is now expected to
  // usually happen via the memory threshold well before this count is hit.
  maxPagesPerBrowser: parseInt(process.env.MAX_PAGES_PER_BROWSER || (isHeroku ? '15' : '50'), 10),
  // PRIMARY recycle trigger: once the shared Chromium process's actual RSS
  // (as reported by `pidusage`, the same number Heroku's own memory metrics
  // are based on) crosses this, the browser is closed and relaunched fresh
  // — even if maxPagesPerBrowser above hasn't been reached yet. Default
  // 350MB gives solid headroom under a 512MB Heroku dyno once Node's own
  // baseline (~100-150MB) is added on top. See browserPool.js's
  // maybeRecycleBrowser().
  memoryRecycleThresholdMb: parseInt(process.env.MEMORY_RECYCLE_THRESHOLD_MB || '350', 10),

  // --- Hybrid local + remote (Browserless.io / Steel.dev) overflow ---
  // OFF by default — the app behaves exactly as before unless this is set.
  // Set to a full Chrome DevTools WebSocket connect URL, INCLUDING your
  // token/API key as a query param, e.g.:
  //   Browserless: wss://production-sfo.browserless.io?token=YOUR_TOKEN
  //   Steel.dev:   wss://connect.steel.dev?apiKey=YOUR_KEY
  // When set, browserPool.js's withPage() will route a page to this remote
  // browser instead of the local one whenever the local browser is either
  // already at full capacity (all puppeteerConcurrency slots busy) or its
  // RSS has crossed remoteOverflowThresholdMb below.
  remoteBrowserWsEndpoint: process.env.BROWSERLESS_WS_ENDPOINT || process.env.REMOTE_BROWSER_WS_ENDPOINT || '',
  // When true (and remoteBrowserWsEndpoint is set), EVERY Puppeteer page —
  // including the very first one — goes straight to the remote overflow
  // browser, and the LOCAL Chromium process is never launched at all on
  // this dyno. Added because on a small (512MB Basic) dyno, even a single
  // local Chromium process's baseline footprint (~150-250MB) combined with
  // the Node app itself was enough to push the whole dyno past its memory
  // quota (R14/R15) during a long-running job — the local browser doesn't
  // help if the dyno can't safely hold even ONE of it. Set
  // FORCE_REMOTE_BROWSER=true once BROWSERLESS_WS_ENDPOINT is configured
  // to remove Chromium's memory footprint from this dyno's budget
  // entirely; local Puppeteer becomes the normal path again if this is
  // unset/false.
  forceRemoteBrowser: (process.env.FORCE_REMOTE_BROWSER || 'false') === 'true',
  // Deliberately LOWER than memoryRecycleThresholdMb (350) above — the goal
  // is to start offloading pages to the remote browser BEFORE the local
  // browser is forced into a hard recycle, so the local process's RSS
  // rarely even gets close to the recycle threshold under sustained load.
  remoteOverflowThresholdMb: parseInt(process.env.REMOTE_OVERFLOW_THRESHOLD_MB || '300', 10),
  requestTimeoutMs: parseInt(process.env.REQUEST_TIMEOUT_MS || '15000', 10),
  minRequestIntervalMs: parseInt(process.env.MIN_REQUEST_INTERVAL_MS || '350', 10),
  maxRetries: parseInt(process.env.MAX_RETRIES || '3', 10),
  // Hard cap on a single store page's HTML response size (axios' Cheerio
  // fetch path — storeScraper.js's fetchHtml()). Without this, one
  // unusually heavy/misbehaving page gets buffered into memory in full
  // before extraction even starts; axios rejects the request once the
  // response body crosses this size instead. 1MB comfortably covers a
  // normal Shopify store page (including inline JSON-LD/theme JS) while
  // still protecting against multi-MB outliers.
  maxHtmlResponseBytes: parseInt(process.env.MAX_HTML_RESPONSE_BYTES || '1000000', 10),

  // --- Job persistence (survives dyno restart/crash) ---
  // The Heroku Redis add-on sets REDIS_URL automatically the moment it's
  // attached — nothing else to configure. When this is empty, jobManager.js
  // falls back to its original local-disk persistence (fine for local dev,
  // but on Heroku that disk is wiped on every dyno restart, so a crash mid-
  // scrape loses in-flight job progress — see jobManager.js for why Redis
  // fixes that specifically).
  redisUrl: process.env.REDIS_URL || process.env.REDISCLOUD_URL || '',

  // --- Separate web + worker dynos (optional — requires Redis) ---
  // Historically the whole app (Express API + socket.io + the actual
  // Puppeteer scraping loop) ran in ONE process/dyno, meaning Chromium
  // memory and normal web-request traffic competed for the same 512MB
  // Heroku quota — the single biggest R14/R15 risk factor. When
  // SCRAPE_QUEUE_MODE=true (and REDIS_URL is set, since the queue itself
  // is a Redis list), src/index.js (the "web" process — see Procfile)
  // stops running scrape jobs itself: startScrape() in scrapeController.js
  // pushes the job id onto a Redis queue instead of calling
  // runScrapeJob() in-process. src/worker.js (the "worker" process — a
  // second `worker: node src/worker.js` line in Procfile, scaled as its
  // own dyno) does nothing BUT pop job ids off that queue and run them —
  // so Chromium only ever competes with the worker dyno's own baseline,
  // never with the web dyno serving HTTP/socket.io traffic.
  // OFF by default: with this unset/false, everything behaves exactly as
  // before (web process both serves requests AND runs scrape jobs), so
  // existing single-dyno deployments (or any deploy that hasn't
  // provisioned a `worker` dyno) are completely unaffected.
  scrapeQueueMode: (process.env.SCRAPE_QUEUE_MODE || 'false') === 'true',
  // Redis list key the queue is pushed to / popped from. Kept separate
  // from the job:meta:*/job:results:* keys jobManager.js already uses.
  scrapeQueueKey: process.env.SCRAPE_QUEUE_KEY || 'scrape:job-queue',
  // How long worker.js's BRPOP blocks waiting for a new job id before
  // looping again (just to log a heartbeat / stay responsive to
  // SIGTERM) — not a job timeout, purely a poll-loop cadence.
  scrapeQueuePollSeconds: parseInt(process.env.SCRAPE_QUEUE_POLL_SECONDS || '5', 10),

  puppeteerHeadless: (process.env.PUPPETEER_HEADLESS || 'true') === 'true',

  // --- Live Google Sheets export (optional) ---
  // If all three are set, every scrape job writes a "search header" row
  // followed by a live-updating row per lead directly into a Google Sheet,
  // in addition to the normal in-app results table / .xlsx export.
  // See services/sheetsService.js.
  googleSheetsId: process.env.GOOGLE_SHEETS_ID || '',
  googleServiceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
  // .env files can't hold real newlines, so the private key is stored with
  // literal "\n" sequences and unescaped here.
  googlePrivateKey: (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  googleSheetsTabName: process.env.GOOGLE_SHEETS_TAB_NAME || 'Leads',

  // --- Email (Gmail SMTP via nodemailer) ---
  // OFF by default (emailService.isEnabled() below returns false) unless
  // BOTH are set. Requires a Gmail account with 2-Step Verification turned
  // on, and an App Password generated for it (NOT your normal Gmail
  // password — Google blocks plain-password SMTP login for third-party
  // apps). See emailService.js for exactly how these are used.
  gmailUser: process.env.GMAIL_USER || '',
  gmailAppPassword: process.env.GMAIL_APP_PASSWORD || '',
  // Friendly "From" display name on outgoing mail — the address itself is
  // always gmailUser above (Gmail SMTP rejects sending "from" any other
  // address unless it's a verified alias on the same account).
  emailFromName: process.env.EMAIL_FROM_NAME || 'Shopify Leads Tool',
  // Where admin-facing alerts (e.g. the DB size monitor) get sent.
  // Defaults to gmailUser itself if not set separately.
  adminAlertEmail: process.env.ADMIN_ALERT_EMAIL || process.env.GMAIL_USER || '',
  // Where the "Contact our sales team" form (guest preview popup on the
  // industry pages) is delivered. See controllers/contactController.js.
  // Every sales inquiry is emailed to ALL of these addresses. To change the list on the
  // server set SALES_CONTACT_EMAIL to a comma-separated list (it replaces this default).
  salesContactEmails: (process.env.SALES_CONTACT_EMAIL ||
    'zeeshan@sanomads.us,harry@sanomads.us,laibauaf22@gmail.com')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean),
  // First address of the list: shown to the visitor if sending fails.
  get salesContactEmail() {
    return this.salesContactEmails[0];
  },

  // --- Free guest preview on the industry pages (/dentist-leads etc.) ---
  // A logged-out visitor can run a Custom Query search and is shown up to 3
  // sample leads (each with BOTH phone and email), then a sales popup.
  // Abuse protection: max preview searches per guest cookie / per IP per hour
  // (in-memory, per process — see services/guestPreviewService.js).
  guestPreviewSearchesPerHour: parseInt(process.env.GUEST_PREVIEW_SEARCHES_PER_HOUR, 10) || 5,
  guestPreviewSearchesPerHourPerIp: parseInt(process.env.GUEST_PREVIEW_SEARCHES_PER_HOUR_PER_IP, 10) || 12,

  // --- One-time free leads per visitor (guestLimitService.js) ---
  // A logged-out visitor's free allowance is remembered PERMANENTLY in the
  // database against: their guest cookie, a device id (localStorage) and
  // their IP address. If ANY of the three has already used the free leads,
  // the visitor is sent to the "contact sales" form — so refreshing, clearing
  // cookies or opening a private window does not give a second free claim.
  // Set GUEST_IP_LIMIT_ENABLED=false to stop counting by IP (e.g. if many real
  // users share one office / mobile-carrier IP and get blocked by mistake).
  guestIpLimitEnabled: String(process.env.GUEST_IP_LIMIT_ENABLED ?? 'true').toLowerCase() !== 'false',

  // How many reverse proxies sit in front of this server (Heroku router = 1,
  // Cloudflare + Heroku = 2). Needed so req.ip is the VISITOR's IP and not the
  // proxy's. Set TRUST_PROXY=0 if the server is exposed directly.
  trustProxy: Number.isFinite(parseInt(process.env.TRUST_PROXY, 10)) ? parseInt(process.env.TRUST_PROXY, 10) : 1,

  // --- DB size monitor (auto-export + auto-clear) ---
  // Runs on an interval (see services/dbMonitorService.js) and only ever
  // looks at the `leads` table's row COUNT, never its content directly.
  // THREE thresholds, all warning about the same eventual action:
  //   dbWarningThreshold      — 1st admin warning email (guarded by
  //                             SystemState.warning90kSentAt so a
  //                             restart/redeploy can't re-send it).
  //   dbFinalWarningThreshold — 2nd, more urgent admin warning shortly
  //                             before the export+clear actually happens
  //                             (guarded by SystemState.finalWarningSentAt).
  //                             Defaults to 2,000 rows below the export
  //                             threshold if not set explicitly.
  //   dbExportThreshold       — exports every Lead row to an .xlsx via
  //                             ExcelJS, emails it to the admin as an
  //                             attachment, then deletes ONLY the Lead rows
  //                             (Job rows are kept, so job history/search
  //                             history/analytics keep working — see
  //                             analyticsController.js and
  //                             adminController.js, which compute every
  //                             chart/KPI from the `jobs` table's own
  //                             leadsFound/successfulCount/failedCount
  //                             counters, not by counting `leads` rows, for
  //                             exactly this reason).
  // Both/all defaults are safely below Heroku Postgres's typical free/hobby
  // row-count or storage ceilings — override via env if your plan differs.
  dbMonitorIntervalMs: parseInt(process.env.DB_MONITOR_INTERVAL_MS || String(15 * 60 * 1000), 10),
  dbWarningThreshold: parseInt(process.env.DB_WARNING_THRESHOLD || '90000', 10),
  dbExportThreshold: parseInt(process.env.DB_EXPORT_THRESHOLD || '99000', 10),
  dbFinalWarningThreshold: parseInt(
    process.env.DB_FINAL_WARNING_THRESHOLD ||
      String(Math.max(parseInt(process.env.DB_EXPORT_THRESHOLD || '99000', 10) - 2000, 0)),
    10
  ),

  // --- VIP accounts (manual export disabled) ---
  // These 4 accounts' leads are ONLY ever saved automatically, straight to
  // the shared default Google Sheet (each into their own named tab — see
  // sheetsService.js's resolveTabName()), the moment a search finishes.
  // They are not allowed to manually export (no .xlsx download, no
  // "push to Google Sheet" — neither the default sheet nor a pasted
  // external link). Every other logged-in user (and guests) keep full
  // access to every export option, unchanged.
  //
  // Override/extend via VIP_EMAILS in .env (comma-separated) if this list
  // ever needs to change without touching code; defaults to the 4 accounts
  // requested. Matching is case-insensitive.
  vipEmails: (
    process.env.VIP_EMAILS ||
    'abdulhaseeb@sanomads.us,abdullahimran@sanomads.us,lyba123@google.com,david456@google.com'
  )
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),

  // --- Allowed accounts (private deployment) ---
  // Only these email addresses are allowed to sign up or log in at all —
  // everyone else's register/login attempt is rejected before a password
  // is even checked, so this is a full access allowlist, not just VIP
  // status. Override/extend via ALLOWED_EMAILS in .env (comma-separated)
  // without touching code; matching is case-insensitive. Leave
  // ALLOWED_EMAILS unset/empty in .env to disable the allowlist entirely
  // (falls back to this hardcoded default list, so removing this default
  // to "open up" the site means setting ALLOWED_EMAILS explicitly, not
  // just deleting an env var).
  // muhammaddaoudqadir@gmail.com was previously removed from this list,
  // then added back on request — now allowed to sign up/log in again.
  // lyba123@google.com remains removed (not in the list below).
  allowedEmails: (
    process.env.ALLOWED_EMAILS ||
    'laiba@sanomads.us,daniyal@sanomads.com,abdullahimran@sanomads.us,abdulhaseeb@sanomads.us,zeeshan@sanomads.us,harry@sanomads.us,muhammaddaoudqadir@gmail.com'
  )
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),

  // --- Admin dashboard access (private — 3 accounts only) ---
  // Only these email addresses can view the /admin dashboard (site-wide
  // analytics: all users' leads, Serper key usage, etc. — see
  // controllers/adminController.js). Separate from vipEmails/allowedEmails
  // above — being VIP or being allowed to log in does NOT grant admin
  // access. Override/extend via ADMIN_EMAILS in .env (comma-separated).
  // Matching is case-insensitive. Set to exactly these 3 real accounts —
  // laiba@sanomads.us and abdullahimran@sanomads.us (both in allowedEmails
  // above, both able to log in) are deliberately NOT in this list, so they
  // can use the app but cannot open /admin. Nobody else is granted this
  // even if ADMIN_EMAILS is left unset (falls back to this hardcoded
  // default list below, same as allowedEmails' fallback pattern).
  adminEmails: (
    process.env.ADMIN_EMAILS ||
    'zeeshan@sanomads.us,daniyal@sanomads.com,harry@sanomads.us'
  )
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),

  // A phone/email is only blanked as "shared/inauthentic" (see
  // dedupe.js -> filterAuthenticContacts) if it repeats across MORE than
  // this many different domains in the same batch. Default 4: small
  // multi-brand groups (2-4 sibling stores sharing one real number) are
  // kept; a number spread across a large, unrelated swath of the batch
  // (the real signature of a shared widget/theme default) still gets
  // cleared. Raise this if you're scraping a niche known to have big
  // legitimate multi-store groups; lower it (e.g. to 1, the old behavior)
  // if you'd rather be maximally aggressive about stripping repeats.
  sharedContactMinDomains: parseInt(process.env.SHARED_CONTACT_MIN_DOMAINS || '4', 10),

  // OFF by default — a search for one country (e.g. United Kingdom) should
  // only ever report a confirmed United Kingdom number, never a store's
  // US/Malaysia/Australia/etc. number just because that's what happened to
  // be on the page. If explicitly enabled, when no phone number matching
  // the requested country's calling code can be found anywhere on a
  // store's pages, extractors.extractBestGuessPhone() is used as an
  // absolute last resort to report ANY valid phone number found instead of
  // "Not found", flagged via the `phoneNumberIsBestGuess` field on the
  // result (and shown in exports with an explicit "other country" label —
  // see exportService.js/sheetsService.js). See storeScraper.js step 7.
  //
  // Was defaulting to 'true' — meaning ANY deployment that never explicitly
  // set ALLOW_BEST_GUESS_PHONE_COUNTRY in its .env silently got cross-
  // country numbers mixed into a single-country search's results. Flipped
  // to 'false' so this only ever turns on when someone deliberately opts
  // in via the env var.
  allowBestGuessPhoneCountry: (process.env.ALLOW_BEST_GUESS_PHONE_COUNTRY || 'false') === 'true',

  // --- AI lead enrichment (Phase 0: config only) ---
  // When a Mature lead (phone + email) is found, it is later sent for
  // enrichment: address, public socials, owner, public employees, site
  // drawbacks and improvement ideas. Libraries handle what they can do
  // accurately; Gemini handles the rest. Everything below is OFF-safe: if
  // GEMINI_API_KEY is empty, isAiEnrichmentEnabled() returns false and the
  // scraper behaves exactly as before.
  // Only 'gemini' is supported right now; the switch exists so another
  // provider can be added later without touching the callers.
  aiProvider: String(process.env.AI_PROVIDER || 'gemini').trim().toLowerCase(),
  // NEVER log or return this value to the frontend.
  geminiApiKey: String(process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: cleanModelName(process.env.GEMINI_MODEL) || 'gemini-3.1-flash-lite',
  // Master switch. Set ENRICHMENT_ENABLED=false to pause all AI calls
  // (e.g. to save credits) without removing the API key.
  enrichmentEnabled: String(process.env.ENRICHMENT_ENABLED ?? 'true').toLowerCase() !== 'false',
  // How many leads are enriched at the same time across the whole app.
  // Clamped to 1-3 so a bad env value can't flood the API or the dyno.
  enrichmentConcurrency: boundedInt(process.env.ENRICHMENT_CONCURRENCY, 1, { min: 1, max: 3 }),
  // Max time for one lead's enrichment before it is marked failed.
  enrichmentTimeoutMs: boundedInt(process.env.ENRICHMENT_TIMEOUT_MS, 60000, { min: 10000, max: 180000 }),
  // Retries for a failed lead (429 / network errors).
  enrichmentMaxRetries: boundedInt(process.env.ENRICHMENT_MAX_RETRIES, 2, { min: 0, max: 5 }),
  // Cost guard: max leads enriched per day (0 = no AI calls at all).
  enrichmentDailyLimit: boundedInt(process.env.ENRICHMENT_DAILY_LIMIT, 500, { min: 0, max: 100000 }),
  // Optional: double-check a found address with OpenStreetMap Nominatim
  // (free, max 1 request/second). Off by default; set
  // ADDRESS_GEOCODE_ENABLED=true to turn on. See enrichment/siteSignals.js.
  addressGeocodeEnabled: String(process.env.ADDRESS_GEOCODE_ENABLED || 'false').toLowerCase() === 'true',

  // --- Store intel (Phase 9) ---
  // Read the store's own public product list (/products.json): product count,
  // average price, top categories, best sellers. Free, no API. Set
  // CATALOG_ENABLED=false to skip it.
  catalogEnabled: String(process.env.CATALOG_ENABLED ?? 'true').toLowerCase() !== 'false',
  // Optional paid APIs. Each is OFF while its key is empty. NEVER log these
  // or send them to the browser.
  // Decision makers' work emails (https://hunter.io).
  hunterApiKey: String(process.env.HUNTER_API_KEY || '').trim(),
  // Monthly visits + estimated revenue (https://storeleads.app).
  storeLeadsApiKey: String(process.env.STORELEADS_API_KEY || '').trim(),
  // Store Leads reports sales in cents; set false if your account returns dollars.
  storeLeadsSalesInCents: String(process.env.STORELEADS_SALES_IN_CENTS ?? 'true').toLowerCase() !== 'false',
  // Monthly visits only (https://www.similarweb.com), used if Store Leads has no answer.
  similarWebApiKey: String(process.env.SIMILARWEB_API_KEY || '').trim(),

  userAgents: [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0',
  ],
};

export function randomUserAgent() {
  const list = config.userAgents;
  return list[Math.floor(Math.random() * list.length)];
}

// True if the given email belongs to one of the 4 VIP accounts (see
// config.vipEmails above). Case-insensitive; safe to call with
// null/undefined (guests, or a job with no user attached).
export function isVipEmail(email) {
  if (!email) return false;
  return config.vipEmails.includes(String(email).trim().toLowerCase());
}

// True if the given email is allowed to register/log in at all (see
// config.allowedEmails above). Case-insensitive; safe to call with
// null/undefined.
export function isAllowedEmail(email) {
  if (!email) return false;
  return config.allowedEmails.includes(String(email).trim().toLowerCase());
}

// True if the given email is one of the (up to 2, by default) accounts
// allowed to view the admin dashboard (see config.adminEmails above).
// Case-insensitive; safe to call with null/undefined. Returns false for
// everyone if ADMIN_EMAILS was never set — there is no hardcoded default
// admin, unlike vipEmails/allowedEmails above.
export function isAdminEmail(email) {
  if (!email) return false;
  return config.adminEmails.includes(String(email).trim().toLowerCase());
}

// True only when AI enrichment can actually run: switched on, provider is
// supported, and an API key is present. Every enrichment caller checks this
// first, so a missing key simply means "no enrichment", never a crash.
export function isAiEnrichmentEnabled() {
  return (
    config.enrichmentEnabled &&
    config.aiProvider === 'gemini' &&
    !!config.geminiApiKey &&
    config.enrichmentDailyLimit > 0
  );
}

export default config;