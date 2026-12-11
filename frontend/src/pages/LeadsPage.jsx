import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import SearchForm from '../components/SearchForm.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import ResultsTable from '../components/ResultsTable.jsx';
import LeadsModal from '../components/LeadsModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import SalesContactModal from '../components/SalesContactModal.jsx';
import GuestFreeLeadsPopup from '../components/GuestFreeLeadsPopup.jsx';
import GreetingToast from '../components/GreetingToast.jsx';
import HelpGuideModal, { HelpGuideTrigger } from '../components/HelpGuideModal.jsx';
import RefreshBanner from '../components/RefreshBanner.jsx';
import QueuedSearchModal, { QueuedSearchTrigger, useQueuedSearches } from '../components/QueuedSearchModal.jsx';
import ExportButton from '../components/ExportButton.jsx';
import Reveal from '../components/Reveal.jsx';
import { startScrape, getProgress, getResults, cancelScrape, getGuestUsage } from '../api';
import { getToken } from '../utils/auth.js';
import { getSocket, joinJobRoom, leaveJobRoom, disconnectSocket } from '../socket';
import { saveActiveJob, getActiveJob, clearActiveJob } from '../utils/jobStorage';
import { pageMotionProps } from '../utils/pageTransition.js';

const ACTIVE_STATUSES = ['pending', 'searching', 'scraping'];
// A nodemon reload / Puppeteer crash-and-relaunch on the backend can easily
// take 10-20+ seconds (Node cold start + a fresh Chromium launch) before it's
// answering requests again. At 4 failures x 2s (=8s) this used to give up and
// show "Job not found" well before the backend actually came back — even
// though the job's results were safely on disk the whole time (see
// jobManager.js persistence) and a few more seconds of patience would have
// resumed it cleanly. Raised to comfortably cover a normal restart.
// A Heroku dyno restart after a crash (cold start + app boot) routinely takes
// longer than the old 12 x 2s = ~24s window, so the page gave up and showed
// "Cannot reach the backend" even though the server came back moments later.
// 150 x 2s = ~5 minutes of automatic retrying; polling resumes by itself the
// moment the backend answers again. A 404 (job really gone) still gives up
// quickly, see MAX_NOT_FOUND_POLL_FAILURES below.
const MAX_CONSECUTIVE_POLL_FAILURES = 150;
const MAX_NOT_FOUND_POLL_FAILURES = 5;

// How many rows show inline on the generator card before the user has to
// open the "all leads" view. Keeps the card compact instead of the page
// growing forever as results stream in.
const PREVIEW_ROWS = 10;

// Copy for the "How this works" popup (HelpGuideModal.jsx) — one entry per
// field on the form below, in the same top-to-bottom order they appear in,
// so a confused first-time user can read this once and know exactly what
// to type where.
const GENERATE_LEADS_HELP_STEPS = [
  {
    label: 'Search by Google vs Search by Shopify Catalog',
    description:
      'Two ways to find stores. "Search by Google" runs a Google search for Shopify stores matching your niche/location. "Search by Shopify Catalog" instead pulls directly from Shopify\'s own store catalog usually faster, but it needs a niche selected below.',
  },
  {
    label: 'Shopify Niche',
    description:
      'Pick the category of Shopify store you\'re targeting, e.g. "Fashion & Apparel". This is required for Catalog search, and optional (but recommended) for Google search.',
  },
  {
    label: 'Country',
    description: 'Pick the country to search in. Results are narrowed to Shopify stores based there.',
  },
  {
    label: 'Town (optional)',
    description:
      'Add a specific city or town, e.g. "New York", to narrow the search further. Leave it empty to search the whole country instead.',
  },
  {
    label: 'ZIP Codes (optional)',
    description:
      'Add up to 50 ZIP codes to run a batch search, one search per ZIP code instead of a single broad one. Leave this empty if you already filled in Town, or want no location filter at all.',
  },
  {
    label: 'Search query preview',
    description:
      'The highlighted box above "Start Scraping" shows exactly what will be searched, built live from everything you filled in above.',
  },
];

function describeError(err) {
  if (err?.response?.data?.error) {
    return err.response.data.error;
  }
  if (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error') {
    return `Cannot reach the backend at ${import.meta.env.VITE_API_URL || 'http://localhost:5000'}. Is the backend running? Check for CORS_ORIGIN mismatch or a crashed server.`;
  }
  if (err?.code === 'ECONNABORTED') {
    return 'Request timed out while contacting the backend.';
  }
  return err?.message || 'Failed to start scraping job.';
}

// This is the exact scrape flow that used to live inline in App.jsx —
// moved here unchanged (jobId/polling/socket/results state and effects are
// identical) so the /generate route now owns it instead of the root route.
export default function LeadsPage() {
  // If we got here via a CTA that requested a specific tab (e.g. the bottom
  // banner linking straight to "Search by Shopify Catalog"), it's passed as
  // router state — see useGenerateLeadsNav(source) in transitionFlash.jsx.
  const location = useLocation();
  const navigate = useNavigate();
  const initialSource = location.state?.source || location.state?.rerun?.source;
  // Prefill coming from the Progress Report's "Re-run failed ZIPs" button.
  const rerunValues = location.state?.rerun;

  const [jobId, setJobId] = useState(null);
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState({});
  const [results, setResults] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const [showAllLeads, setShowAllLeads] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  // Set the moment a job reaches a final state (completed/failed/cancelled)
  // — see setJobFinished() below. While true, SearchForm is locked and
  // RefreshBanner is shown instead of the normal actions row, forcing the
  // user to explicitly refresh (after saving/exporting their data) before
  // a new search can be started.
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [showRefreshConfirm, setShowRefreshConfirm] = useState(false);
  // Guest 3-free-leads gate: once the free leads are used up, the "Contact
  // sales team" form (SalesContactModal.jsx) opens. guestInfo mirrors
  // whatever the backend last reported (guest:true/false,
  // guestLeadsUsed/Remaining) — used only to render the small "X of 10
  // free leads" hint below the form; it plays no part in enforcement,
  // which always happens server-side (see scrapeController.startScrape /
  // scrapeOrchestrator.js).
  const [showSales, setShowSales] = useState(false);
  // Makes sure the sales form pops up only ONCE per limit hit (progress is
  // polled every 2s and keeps reporting requiresLogin after the limit).
  const salesShownRef = useRef(false);
  const [showHelpGuide, setShowHelpGuide] = useState(false);
  // Optional "Queue" popup — lines up an extra search that the server starts
  // by itself after the current one finishes (see QueuedSearchModal.jsx).
  const [showQueue, setShowQueue] = useState(false);
  const isLoggedIn = !!getToken();
  const queued = useQueuedSearches(isLoggedIn, showQueue ? 15000 : 30000);
  const queuedWaitingCount = (queued.data?.items || []).filter(
    (i) => i.status === 'pending' || i.status === 'starting'
  ).length;
  const [guestInfo, setGuestInfo] = useState(null);
  const pollRef = useRef(null);
  const pollFailuresRef = useRef(0);
  // True while the "connection lost, retrying" notice below is showing, so it
  // is cleared again automatically once polling succeeds.
  const reconnectingRef = useRef(false);
  const jobIdRef = useRef(null);
  // True from the moment "Generate" is clicked until the /scrape/start
  // request returns — blocks a double-click (or a second submit) from firing
  // a second job before `status` has had a chance to flip to active.
  const isStartingRef = useRef(false);
  // Guards against overlapping /progress requests: without this, if the
  // backend is slow to respond (e.g. busy scraping), the 2-second interval
  // keeps firing new requests on top of the one still pending, which piles
  // more load onto an already-slow backend and makes the UI look frozen
  // for much longer than necessary.
  const pollInFlightRef = useRef(false);
  // Mirrors `results` on every render so beginPolling's setInterval callback
  // (created once, closes over stale state otherwise) always sees the
  // CURRENT results length rather than whatever it was when the interval
  // was set up. Used below to detect "the backend has more results than we
  // do locally" — the trigger for the incremental results fetch.
  const resultsRef = useRef([]);
  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  const isActive = ACTIVE_STATUSES.includes(status);

  const cleanupSocket = () => {
    if (jobIdRef.current) leaveJobRoom(jobIdRef.current);
  };

  // Runs once, on mount. Shows "X of 10 free leads remaining" right away
  // for a logged-out visitor (including a RETURNING guest who already used
  // some of their allowance in an earlier session) — instead of them only
  // finding out once they submit a search and get rejected. No-op (and no
  // request at all) for a logged-in user, since the guest limit never
  // applies to them.
  useEffect(() => {
    if (getToken()) return;
    let stale = false;
    getGuestUsage()
      .then((data) => {
        if (stale || !data.guest) return;
        setGuestInfo({
          guest: true,
          limit: data.limit,
          guestLeadsUsed: data.used,
          guestLeadsRemaining: data.remaining,
        });
      })
      .catch(() => {
        // Non-critical — the backend still enforces the real limit on
        // /scrape/start regardless of whether this hint loaded.
      });
    return () => {
      stale = true;
    };
  }, []);

  // Runs once. Wires up live socket listeners for whatever job is being
  // watched (jobIdRef.current) — this stays valid across a resumed job
  // too, since it always reads the ref rather than a jobId captured at
  // mount time.
  useEffect(() => {
    const socket = getSocket();

    const onProgress = (payload) => {
      if (payload.jobId !== jobIdRef.current) return;
      setStatus(payload.status);
      setProgress(payload.progress);
    };

    const onResult = (payload) => {
      if (payload.jobId !== jobIdRef.current) return;
      setResults((prev) => [...prev, payload.store]);
    };

    const onStatus = (payload) => {
      if (payload.jobId !== jobIdRef.current) return;
      setStatus(payload.status);
      if (payload.status === 'failed' && payload.error) {
        setErrorMsg(payload.error);
      }
      if (!ACTIVE_STATUSES.includes(payload.status)) {
        clearInterval(pollRef.current);
        cleanupSocket();
        // Job reached a final state (completed/failed/cancelled) — nothing
        // left to resume next time the page opens.
        clearActiveJob();
        setNeedsRefresh(true);
      }
    };

    socket.on('job:progress', onProgress);
    socket.on('job:result', onResult);
    socket.on('job:status', onStatus);

    return () => {
      socket.off('job:progress', onProgress);
      socket.off('job:result', onResult);
      socket.off('job:status', onStatus);
      clearInterval(pollRef.current);
      cleanupSocket();
      disconnectSocket();
    };
  }, []);

  // Runs once, after the socket listeners above are already attached.
  // If a job was left running (user went to the home page/FAQ, refreshed,
  // or closed and reopened the tab/browser), pick it back up: fetch its
  // current progress + results right away, then keep watching it exactly
  // like a freshly-started job (live socket updates + polling fallback)
  // until it finishes or the user cancels it.
  useEffect(() => {
    const savedJobId = getActiveJob();
    if (!savedJobId) return;

    let stale = false;

    (async () => {
      try {
        const progressData = await getProgress(savedJobId);
        if (stale) return;

        jobIdRef.current = savedJobId;
        setJobId(savedJobId);
        setStatus(progressData.status);
        setProgress(progressData.progress);

        const resultsData = await getResults(savedJobId);
        if (stale) return;
        setResults(resultsData.results || []);

        if (ACTIVE_STATUSES.includes(progressData.status)) {
          joinJobRoom(savedJobId);
          beginPolling(savedJobId);
        } else {
          // It finished while nobody was watching — show the final
          // results but there's nothing left to resume.
          clearActiveJob();
        }
      } catch {
        // Job no longer exists on the backend (e.g. it finished and its
        // 1-hour TTL passed, or the server was restarted with no
        // persisted file left) — just drop the stale reference silently.
        clearActiveJob();
      }
    })();

    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStart = async (formValues) => {
    // Guests get a few free leads (see guestLimitService's
    // GUEST_FREE_LEAD_LIMIT). If a returning guest already used them all,
    // the backend would reject this with LOGIN_REQUIRED anyway, so show
    // the sales form right away without making the request.
    if (!getToken() && guestInfo?.guestLeadsRemaining === 0) {
      setShowSales(true);
      return;
    }

    if (isStartingRef.current || isActive) return;
    isStartingRef.current = true;

    setErrorMsg(null);
    setResults([]);
    setProgress({});
    setShowAllLeads(false);
    setNeedsRefresh(false);
    try {
      const { jobId: newJobId, status: newStatus } = await startScrape(formValues);
      jobIdRef.current = newJobId;
      setJobId(newJobId);
      setStatus(newStatus);
      saveActiveJob(newJobId);
      joinJobRoom(newJobId);
      beginPolling(newJobId);
    } catch (err) {
      // Guest already used their free leads (see
      // guestLimitService.getEffectiveLimit) — the backend never even
      // started a job, so show the sales form instead of a generic error.
      if (err?.response?.status === 403 && err?.response?.data?.code === 'LOGIN_REQUIRED') {
        setGuestInfo((prev) => ({
          ...prev,
          guest: true,
          limit: err.response.data.limit ?? prev?.limit,
          guestLeadsUsed: err.response.data.used,
          guestLeadsRemaining: err.response.data.remaining,
        }));
        setShowSales(true);
        return;
      }
      // The server allows only ONE active search per account. Happens when the
      // same account already has a search running in another tab/device. If
      // that job is the one this browser is tracking, just re-attach to it.
      if (err?.response?.status === 409 && err?.response?.data?.code === 'JOB_ALREADY_RUNNING') {
        const activeJobId = err.response.data.activeJobId;
        setErrorMsg(err.response.data.error);
        if (activeJobId && getActiveJob() === activeJobId) {
          try {
            const progressData = await getProgress(activeJobId);
            const resultsData = await getResults(activeJobId);
            jobIdRef.current = activeJobId;
            setJobId(activeJobId);
            setStatus(progressData.status);
            setProgress(progressData.progress);
            setResults(resultsData.results || []);
            if (ACTIVE_STATUSES.includes(progressData.status)) {
              joinJobRoom(activeJobId);
              beginPolling(activeJobId);
            }
          } catch {
            // couldn't re-attach — the error message above is still shown
          }
        }
        return;
      }
      setErrorMsg(describeError(err));
    } finally {
      isStartingRef.current = false;
    }
  };

  const beginPolling = (id) => {
    clearInterval(pollRef.current);
    pollFailuresRef.current = 0;
    pollInFlightRef.current = false;
    pollRef.current = setInterval(async () => {
      if (pollInFlightRef.current) return; // previous /progress call hasn't returned yet — skip this tick
      pollInFlightRef.current = true;
      try {
        const progressData = await getProgress(id);
        pollFailuresRef.current = 0;
        if (reconnectingRef.current) {
          reconnectingRef.current = false;
          setErrorMsg(null);
        }
        setStatus(progressData.status);
        setProgress(progressData.progress);

        // Track/show guest usage as it streams in (see
        // scrapeController.getProgress). The moment the guest's last free
        // store lands, show the sales form right away (once) —
        // don't wait for the job to finish settling, since any remaining
        // candidates the backend is still working through won't produce
        // any further counted leads for this guest anyway (see
        // scrapeOrchestrator.js guest-accounting block).
        if (progressData.guest) {
          setGuestInfo((prev) => ({
            ...prev,
            guest: true,
            guestLeadsUsed: progressData.guestLeadsUsed,
            guestLeadsRemaining: progressData.guestLeadsRemaining,
          }));
          if (progressData.requiresLogin && !salesShownRef.current) {
            salesShownRef.current = true;
            setShowSales(true);
          }
        }

        // Incremental results fetch — the normal/local path already gets
        // each new store the instant it's found via the `job:result` socket
        // event (see onResult above), so resultsRef.current.length usually
        // already matches progressData.resultsCount and this is a no-op.
        // But when the actual scrape is running on a SEPARATE worker dyno
        // (SCRAPE_QUEUE_MODE=true — see worker.js), that process has no
        // socket.io server of its own, so no `job:result` event is ever
        // emitted and the table would otherwise stay empty until the whole
        // job finishes. Comparing counts here and fetching only when the
        // backend is actually ahead keeps this a rare, cheap catch-up call
        // instead of re-fetching the whole array every 2 seconds regardless
        // (the exact cost this design originally avoided — see the comment
        // on the end-of-job fetch below).
        if (
          typeof progressData.resultsCount === 'number' &&
          progressData.resultsCount > resultsRef.current.length
        ) {
          try {
            const liveResultsData = await getResults(id);
            setResults(liveResultsData.results || []);
          } catch (err) {
            // Non-fatal — the progress bar/percentage above is still
            // accurate either way, and the next tick (or the guaranteed
            // end-of-job fetch below) will try again.
            console.debug(`Incremental results fetch failed: ${err.message}`);
          }
        }

        // Only fetch the full results array once, right when the job
        // settles (completed/failed/cancelled). While the job is still
        // active, results already arrive incrementally via the
        // `job:result` socket event (see onResult above) — re-fetching the
        // whole (growing) results array here too, every 2 seconds, on top
        // of a Puppeteer job that's already using real CPU/RAM, used to
        // pile up right when the array was largest (i.e. near the end of a
        // big search) and could stall the backend long enough to trip the
        // frontend's request-timeout fallback below.
        if (!ACTIVE_STATUSES.includes(progressData.status)) {
          clearInterval(pollRef.current);
          cleanupSocket();
          clearActiveJob();
          setNeedsRefresh(true);
          const resultsData = await getResults(id);
          setResults(resultsData.results);
          if (progressData.status === 'failed') {
            setErrorMsg(progressData.error || 'Scraping failed.');
          }
        }
      } catch (err) {
        pollFailuresRef.current += 1;
        const jobGone = err?.response?.status === 404;
        const failureLimit = jobGone ? MAX_NOT_FOUND_POLL_FAILURES : MAX_CONSECUTIVE_POLL_FAILURES;
        if (pollFailuresRef.current < failureLimit) {
          // Keep retrying quietly, but tell the user the connection dropped
          // instead of leaving a frozen progress bar with no explanation.
          if (!jobGone && pollFailuresRef.current >= 3 && !reconnectingRef.current) {
            reconnectingRef.current = true;
            setErrorMsg('Connection to the server was lost. Reconnecting automatically...');
          }
          return;
        }
        reconnectingRef.current = false;
        clearInterval(pollRef.current);
        setStatus('unknown');
        setErrorMsg(
          `${describeError(err)} The job may still be running on the backend, check back or start a new search.`
        );
      } finally {
        pollInFlightRef.current = false;
      }
    }, 2000);
  };

  // Loads a search that the queue started on its own into this page (progress,
  // results table, export) — same as resuming a job after a refresh. Only
  // offered by the Queue popup while nothing is running here.
  const handleShowQueuedJob = async (id) => {
    if (!id || isActive) return;
    try {
      const progressData = await getProgress(id);
      const resultsData = await getResults(id);
      clearInterval(pollRef.current);
      cleanupSocket();
      jobIdRef.current = id;
      setJobId(id);
      setStatus(progressData.status);
      setProgress(progressData.progress);
      setResults(resultsData.results || []);
      setErrorMsg(null);
      setShowAllLeads(false);
      setShowQueue(false);
      if (ACTIVE_STATUSES.includes(progressData.status)) {
        saveActiveJob(id);
        setNeedsRefresh(false);
        joinJobRoom(id);
        beginPolling(id);
      } else {
        clearActiveJob();
        setNeedsRefresh(true);
      }
    } catch (err) {
      setErrorMsg(describeError(err));
    }
  };

  // Cancel button no longer cancels directly — it just opens the confirm
  // popup. The job keeps running untouched unless the user explicitly
  // confirms "Yes".
  const handleCancelClick = () => {
    if (!jobId) return;
    setShowCancelConfirm(true);
  };

  const handleConfirmCancel = async () => {
    setShowCancelConfirm(false);
    if (!jobId) return;
    try {
      const { status: cancelledStatus } = await cancelScrape(jobId);
      // Apply the cancellation locally the moment the backend confirms it,
      // instead of waiting on the live socket event / next poll tick to
      // unlock the form. Previously this function did nothing with the
      // response and just trusted a later 'job:status' push (or the 2s
      // poll) to flip `status` away from an active value — if that single
      // message was ever missed (a dropped/late socket event, a
      // backgrounded tab pausing timers, a reconnect happening at the
      // wrong moment, etc.) the page was stuck showing "scraping" forever,
      // the whole form stayed disabled, and nothing short of a hard
      // refresh would recover it. The backend's cancel endpoint already
      // returns the confirmed status synchronously (see
      // scrapeController.cancelScrape), so there's no reason to wait for
      // anything else.
      setStatus(cancelledStatus || 'cancelled');
      clearInterval(pollRef.current);
      cleanupSocket();
      clearActiveJob();
      setNeedsRefresh(true);
    } catch (err) {
      // The cancel request itself failed (network/server error) — the job
      // is genuinely still running on the backend, so leave the UI as-is
      // and let the user see why instead of silently doing nothing; they
      // can hit Cancel again.
      setErrorMsg(describeError(err));
    }
  };

  const handleRefreshClick = () => {
    setShowRefreshConfirm(true);
  };

  const handleConfirmRefresh = () => {
    // A real, full browser refresh — not a soft state reset — so every
    // piece of in-memory state (results, progress, guest hint, etc.)
    // reloads clean from the server exactly like a first visit. There's
    // nothing to resume: clearActiveJob() already ran the moment this job
    // finished (see the terminal-status branches above).
    window.location.reload();
  };

  return (
    <motion.div className="page" {...pageMotionProps}>
      <Header />
      <GreetingToast kind="generate" pageKey="generate" />

      <section id="generate" className="generator generator-page">
        {/* Purely decorative floating glow orbs — see .generator-page-glow
            in styles.css. Sits behind everything (z-index: 0) and never
            intercepts clicks. */}
        <div className="generator-page-glow" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className="wrap">
          <Reveal className="section-head" duration={0.6}>
            <div className="eyebrow" style={{ justifyContent: 'center' }}>the tool</div>
            <div className="section-head-heading-row">
              <h2>Generate your leads</h2>
              <HelpGuideTrigger onClick={() => setShowHelpGuide(true)} label="How to fill in this form" />
            </div>
            <p>
              Enter a country code, then get a page of matching Shopify store leads.
            </p>
          </Reveal>

          <Reveal delay={0.12} duration={0.6} y={36}>
            <div className="gen-card">
              <div className="gen-card-inner">
                <SearchForm
                  onSubmit={handleStart}
                  disabled={isActive || needsRefresh}
                  initialSource={initialSource}
                  initialValues={rerunValues}
                  lockedMessage={isActive ? 'Scraping…' : 'Refresh the page to start a new search'}
                />

                {isLoggedIn && (
                  <QueuedSearchTrigger onClick={() => setShowQueue(true)} pendingCount={queuedWaitingCount} />
                )}

                {errorMsg && <div className="error-banner">{errorMsg}</div>}

                {jobId && (
                  <>
                    <ProgressBar status={status} progress={progress} resultsCount={results.length} />

                    {needsRefresh && <RefreshBanner onRefreshClick={handleRefreshClick} />}

                    <div className="actions-row">
                      {isActive && (
                        <button className="btn btn-secondary" onClick={handleCancelClick}>
                          Cancel job
                        </button>
                      )}
                      <ExportButton jobId={jobId} disabled={results.length === 0} />
                    </div>

                    <ResultsTable results={results} limit={PREVIEW_ROWS} jobId={jobId} />

                    {results.length > PREVIEW_ROWS && (
                      <div className="show-more-row">
                        <button
                          type="button"
                          className="btn-show-more"
                          onClick={() => setShowAllLeads(true)}
                        >
                          Show more leads
                          <span className="btn-show-more-count">+{results.length - PREVIEW_ROWS}</span>
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <LeadsModal
        open={showAllLeads}
        onClose={() => setShowAllLeads(false)}
        results={results}
        status={jobId ? status : null}
        progress={progress}
        jobId={jobId}
      />

      <ConfirmModal
        open={showCancelConfirm}
        title="Cancel this job?"
        message="Are you sure you want to cancel? Leads already found will stay available, but scraping will stop for good, this can't be undone."
        confirmLabel="Yes, cancel it"
        cancelLabel="No, keep running"
        onConfirm={handleConfirmCancel}
        onCancel={() => setShowCancelConfirm(false)}
      />

      <ConfirmModal
        open={showRefreshConfirm}
        title="Save your data before refresh"
        message="Refreshing will clear this job's results from the page. Make sure you've exported or copied the leads you need first, once you refresh, you'll be ready to start a brand new search."
        confirmLabel="Yes, refresh page"
        cancelLabel="Not yet"
        onConfirm={handleConfirmRefresh}
        onCancel={() => setShowRefreshConfirm(false)}
      />

      {!isLoggedIn && (
        <GuestFreeLeadsPopup
          remaining={guestInfo?.guestLeadsRemaining}
          limit={guestInfo?.limit ?? 3}
          hidden={showSales}
          onContact={() => setShowSales(true)}
          onLogin={() => navigate('/login')}
        />
      )}

      {!isLoggedIn && (
        <SalesContactModal
          open={showSales}
          variant="shopify"
          defaultLeads="Shopify store leads"
          onClose={() => setShowSales(false)}
        />
      )}

      {isLoggedIn && (
        <QueuedSearchModal
          open={showQueue}
          onClose={() => setShowQueue(false)}
          queue={queued.data}
          onRefresh={queued.refresh}
          canShowResults={!isActive}
          onShowResults={handleShowQueuedJob}
        />
      )}

      <HelpGuideModal
        open={showHelpGuide}
        title="How to fill in Generate Leads"
        intro="Find matching Shopify store leads. Here's what each field does:"
        steps={GENERATE_LEADS_HELP_STEPS}
        onClose={() => setShowHelpGuide(false)}
      />

      <Footer />
    </motion.div>
  );
}