import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import SearchForm from '../components/SearchForm.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import ResultsTable from '../components/ResultsTable.jsx';
import LeadsModal from '../components/LeadsModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import LoginGateModal from '../components/LoginGateModal.jsx';
import SalesContactModal from '../components/SalesContactModal.jsx';
import GuestPreviewPopup from '../components/GuestPreviewPopup.jsx';
import GreetingToast from '../components/GreetingToast.jsx';
import HelpGuideModal, { HelpGuideTrigger } from '../components/HelpGuideModal.jsx';
import RefreshBanner from '../components/RefreshBanner.jsx';
import ExportButton from '../components/ExportButton.jsx';
import Reveal from '../components/Reveal.jsx';
import SampleLeadsOffer from '../components/SampleLeadsOffer.jsx';
import IndustryContent from '../components/IndustryContent.jsx';
import LeadTypePicker, { LeadTypeIcon } from '../components/LeadTypePicker.jsx';
import { getLeadType } from '../data/leadTypes.js';
import { startScrape, getProgress, getResults, cancelScrape, getGuestUsage } from '../api';
import { getToken } from '../utils/auth.js';
import { getSocket, joinJobRoom, leaveJobRoom, disconnectSocket } from '../socket';
import { saveActiveJob, getActiveJob, clearActiveJob, CUSTOM_QUERY_STORAGE_KEY } from '../utils/jobStorage';
import { pageMotionProps } from '../utils/pageTransition.js';

// This page is a deliberate near-duplicate of LeadsPage.jsx's job
// lifecycle (start -> socket/poll -> cancel/export -> refresh), NOT a
// shared/parameterized version of it. Kept as its own file, with its own
// state and its own jobStorage key (CUSTOM_QUERY_STORAGE_KEY — see
// jobStorage.js), specifically so a future change to the Shopify search
// flow on /generate can never accidentally affect this "search anything"
// flow, or vice versa.

const ACTIVE_STATUSES = ['pending', 'searching', 'scraping'];
// A Heroku dyno restart after a crash (cold start + app boot) routinely takes
// longer than the old 12 x 2s = ~24s window, so the page gave up and showed
// "Cannot reach the backend" even though the server came back moments later.
// 150 x 2s = ~5 minutes of automatic retrying; polling resumes by itself the
// moment the backend answers again. A 404 (job really gone) still gives up
// quickly, see MAX_NOT_FOUND_POLL_FAILURES below.
const MAX_CONSECUTIVE_POLL_FAILURES = 150;
const MAX_NOT_FOUND_POLL_FAILURES = 5;
const PREVIEW_ROWS = 10;

// Copy for the "How this works" popup (HelpGuideModal.jsx) — one entry per
// field on the form below, in the same top-to-bottom order they appear in,
// so a confused first-time user can read this once and know exactly what
// to type where.
const CUSTOM_QUERY_HELP_STEPS = [
  {
    label: 'Lead type',
    description:
      'First pick a section: Leads for calling (every lead has a phone number), Leads for email marketing (every lead has an email) or Mature leads (every lead has both). All data is still shown for every lead.',
  },
  {
    label: 'How many leads',
    description:
      'Choose how many leads you need. The search stops as soon as that many matching leads are found.',
  },
  {
    label: 'Search query',
    description:
      'Type the kind of business you want, e.g. "dentist", "law firm", "coffee shop". Any business works, not only Shopify stores; it searches Google for exactly what you type.',
  },
  {
    label: 'Country',
    description: 'Pick the country to search in. Results are narrowed to businesses/pages based there.',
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
      'The highlighted box above "Start Scraping" shows exactly what will be searched on Google, built live from everything you filled in above.',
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

// `industry` (optional) comes from IndustryPage.jsx (/dentist-leads etc.).
// When set, the SAME custom-query flow below runs unchanged (scraping, export,
// login gate, queue...), only the search keyword is pre-filled and the
// heading + SEO content sections are swapped in. Without it (the normal
// /custom-query route) nothing changes.
export default function CustomQueryPage({ industry = null }) {
  // Prefill coming from the Progress Report's "Re-run failed ZIPs" button,
  // or (on an industry page) the industry's search keyword.
  const rerunValues =
    useLocation().state?.rerun || (industry ? { customQuery: industry.keyword } : undefined);
  const [jobId, setJobId] = useState(null);
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState({});
  const [results, setResults] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const [showAllLeads, setShowAllLeads] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [showRefreshConfirm, setShowRefreshConfirm] = useState(false);
  const [showLoginGate, setShowLoginGate] = useState(false);
  const [showHelpGuide, setShowHelpGuide] = useState(false);
  const [guestInfo, setGuestInfo] = useState(null);
  // Custom Query section chosen on the first screen: 'phone' (calling),
  // 'email' (email marketing) or 'mature' (phone + email). Not used on the
  // industry pages (/dentist-leads etc.), which keep their own guided form.
  const [leadFocus, setLeadFocus] = useState(null);
  const [targetLeads, setTargetLeads] = useState(null);
  const leadType = getLeadType(leadFocus);
  // Free guest preview: on the industry pages (/dentist-leads etc.) a logged-out
  // visitor can run ONE search for a country + niche and sees up to 3 sample
  // leads (phone + email). Town / ZIP / export stay locked and open the "Contact
  // our sales team" popup. Enforced by the server too (scrapeController.startScrape).
  const isGuestPreview = !!industry && !getToken();
  const [salesModal, setSalesModal] = useState({ open: false, variant: 'limit', feature: null });
  const lastFormRef = useRef(null);
  const previewPopupShownRef = useRef(false);
  const previewPopupTimerRef = useRef(null);
  const openSales = (variant, feature = null) => setSalesModal({ open: true, variant, feature });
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
  const pollInFlightRef = useRef(false);
  const resultsRef = useRef([]);
  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  const isActive = ACTIVE_STATUSES.includes(status);
  // First screen of /custom-query: the three lead-type sections. Skipped on
  // industry pages and whenever a job is already on screen (e.g. resumed
  // after a refresh).
  const showPicker = !industry && !leadFocus && !jobId;

  const cleanupSocket = () => {
    if (jobIdRef.current) leaveJobRoom(jobIdRef.current);
  };

  useEffect(() => {
    if (getToken()) return;
    let stale = false;
    getGuestUsage()
      .then((data) => {
        if (stale || !data.guest) return;
        setGuestInfo({
          guest: true,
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
        clearActiveJob(CUSTOM_QUERY_STORAGE_KEY);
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

  // Resume a job left running on THIS page specifically — reads
  // CUSTOM_QUERY_STORAGE_KEY, never the /generate page's job id, so the
  // two flows can never bleed into each other on refresh (see jobStorage.js).
  useEffect(() => {
    const savedJobId = getActiveJob(CUSTOM_QUERY_STORAGE_KEY);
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
        if (progressData.leadFocus) setLeadFocus(progressData.leadFocus);
        if (progressData.targetLeads) setTargetLeads(progressData.targetLeads);

        const resultsData = await getResults(savedJobId);
        if (stale) return;
        setResults(resultsData.results || []);

        if (ACTIVE_STATUSES.includes(progressData.status)) {
          joinJobRoom(savedJobId);
          beginPolling(savedJobId);
        } else {
          clearActiveJob(CUSTOM_QUERY_STORAGE_KEY);
        }
      } catch {
        clearActiveJob(CUSTOM_QUERY_STORAGE_KEY);
      }
    })();

    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Free preview finished (3 sample leads found, or the search ended): after a
  // short pause so the leads are visible first, open the sales popup once.
  useEffect(() => {
    if (!isGuestPreview || !jobId || previewPopupShownRef.current) return;
    if (!(results.length >= 3 || status === 'completed')) return;
    previewPopupShownRef.current = true;
    previewPopupTimerRef.current = setTimeout(() => openSales('limit'), 1800);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuestPreview, jobId, status, results.length]);
  useEffect(() => () => clearTimeout(previewPopupTimerRef.current), []);

  const handleStart = async (formValues) => {
    // Guests get NO free leads anymore (see guestLimitService's
    // GUEST_FREE_LEAD_LIMIT = 0) — the backend would reject this with
    // LOGIN_REQUIRED regardless, so check locally first and show the
    // login gate immediately, without even making the request, the
    // moment a logged-out visitor hits "Generate".
    if (!getToken() && !isGuestPreview) {
      setShowLoginGate(true);
      return;
    }

    lastFormRef.current = formValues;
    previewPopupShownRef.current = false;
    if (isGuestPreview) {
      // Town / ZIP are locked for guests (the server ignores them as well).
      formValues = { ...formValues, zipCode: '', zipCodes: [], rawQuery: undefined };
    }

    if (isStartingRef.current || isActive) return;
    isStartingRef.current = true;

    setErrorMsg(null);
    setResults([]);
    setProgress({});
    setShowAllLeads(false);
    setNeedsRefresh(false);
    setTargetLeads(formValues.targetLeads || null);
    try {
      const { jobId: newJobId, status: newStatus } = await startScrape(formValues);
      jobIdRef.current = newJobId;
      setJobId(newJobId);
      setStatus(newStatus);
      saveActiveJob(newJobId, CUSTOM_QUERY_STORAGE_KEY);
      joinJobRoom(newJobId);
      beginPolling(newJobId);
    } catch (err) {
      if (err?.response?.status === 429 && err?.response?.data?.code === 'PREVIEW_RATE_LIMITED') {
        setErrorMsg(err.response.data.error);
        openSales('limit');
        return;
      }
      if (err?.response?.status === 403 && err?.response?.data?.code === 'LOGIN_REQUIRED') {
        setGuestInfo({
          guest: true,
          guestLeadsUsed: err.response.data.used,
          guestLeadsRemaining: err.response.data.remaining,
        });
        setShowLoginGate(true);
        return;
      }
      // The server allows only ONE active search per account. Happens when the
      // same account already has a search running in another tab/device. If
      // that job is the one this browser is tracking, just re-attach to it.
      if (err?.response?.status === 409 && err?.response?.data?.code === 'JOB_ALREADY_RUNNING') {
        const activeJobId = err.response.data.activeJobId;
        setErrorMsg(err.response.data.error);
        if (activeJobId && getActiveJob(CUSTOM_QUERY_STORAGE_KEY) === activeJobId) {
          try {
            const progressData = await getProgress(activeJobId);
            const resultsData = await getResults(activeJobId);
            jobIdRef.current = activeJobId;
            setJobId(activeJobId);
            setStatus(progressData.status);
            setProgress(progressData.progress);
            if (progressData.leadFocus) setLeadFocus(progressData.leadFocus);
            setTargetLeads(progressData.targetLeads || null);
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
      if (pollInFlightRef.current) return;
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

        if (progressData.guest) {
          setGuestInfo({
            guest: true,
            guestLeadsUsed: progressData.guestLeadsUsed,
            guestLeadsRemaining: progressData.guestLeadsRemaining,
          });
          if (progressData.requiresLogin) {
            setShowLoginGate(true);
          }
        }

        if (
          typeof progressData.resultsCount === 'number' &&
          progressData.resultsCount > resultsRef.current.length
        ) {
          try {
            const liveResultsData = await getResults(id);
            setResults(liveResultsData.results || []);
          } catch (err) {
            console.debug(`Incremental results fetch failed: ${err.message}`);
          }
        }

        if (!ACTIVE_STATUSES.includes(progressData.status)) {
          clearInterval(pollRef.current);
          cleanupSocket();
          clearActiveJob(CUSTOM_QUERY_STORAGE_KEY);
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

  const handleCancelClick = () => {
    if (!jobId) return;
    setShowCancelConfirm(true);
  };

  const handleConfirmCancel = async () => {
    setShowCancelConfirm(false);
    if (!jobId) return;
    try {
      const { status: cancelledStatus } = await cancelScrape(jobId);
      setStatus(cancelledStatus || 'cancelled');
      clearInterval(pollRef.current);
      cleanupSocket();
      clearActiveJob(CUSTOM_QUERY_STORAGE_KEY);
      setNeedsRefresh(true);
    } catch (err) {
      setErrorMsg(describeError(err));
    }
  };

  const handleLoginGateCancel = async () => {
    setShowLoginGate(false);
    if (!jobId) return;
    try {
      const { status: cancelledStatus } = await cancelScrape(jobId);
      setStatus(cancelledStatus || 'cancelled');
      clearInterval(pollRef.current);
      cleanupSocket();
      clearActiveJob(CUSTOM_QUERY_STORAGE_KEY);
      setNeedsRefresh(true);
    } catch (err) {
      setErrorMsg(describeError(err));
    }
  };

  const handleRefreshClick = () => {
    setShowRefreshConfirm(true);
  };

  const handleConfirmRefresh = () => {
    window.location.reload();
  };

  return (
    <motion.div className="page" {...pageMotionProps}>
      <Header />
      {industry && <GreetingToast kind="industry" industry={industry.singular} pageKey={industry.slug} />}

      <section id="custom-query" className="generator generator-page">
        <div className="generator-page-glow" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className="wrap">
          <Reveal className="section-head" duration={0.6}>
            <div className="eyebrow" style={{ justifyContent: 'center' }}>
              {industry ? `${industry.singular} lead generator` : 'the tool'}
            </div>
            <div className="section-head-heading-row">
              {industry ? (
                <h1 className="industry-h1">{industry.name} Lead List: Phone &amp; Email by City or ZIP</h1>
              ) : (
                <h2>{leadType ? leadType.formTitle : 'Custom Query'}</h2>
              )}
              <HelpGuideTrigger onClick={() => setShowHelpGuide(true)} label="How to fill in this form" />
            </div>
            <p>
              {industry
                ? `${industry.tagline} Pick a country, add a town or ZIP codes, and export the leads to Excel.`
                : leadType
                  ? 'Any kind of business, not only Shopify stores. Choose how many leads you need, what kind of business, and where.'
                  : 'Leads for any kind of business, not only Shopify stores. First choose what you need the leads for.'}
            </p>
          </Reveal>

          <Reveal delay={0.12} duration={0.6} y={36}>
            <div className="gen-card">
              <div className="gen-card-inner">
                {showPicker ? (
                  <LeadTypePicker onSelect={setLeadFocus} />
                ) : (
                <>
                {leadType && (
                  <div className={`lt-banner lt-banner-${leadType.focus}`}>
                    <span className="lt-card-icon">
                      <LeadTypeIcon focus={leadType.focus} />
                    </span>
                    <div className="lt-banner-text">
                      <h3>{leadType.title}</h3>
                      <p>{leadType.formIntro}</p>
                    </div>
                    <button
                      type="button"
                      className="lt-banner-change"
                      onClick={() => setLeadFocus(null)}
                      disabled={!!jobId}
                      title={jobId ? 'Refresh the page to choose another lead type' : undefined}
                    >
                      Change type
                    </button>
                  </div>
                )}
                <SearchForm
                  key={leadFocus || 'default'}
                  mode="custom_query"
                  leadFocus={industry ? null : leadFocus}
                  initialValues={rerunValues}
                  onSubmit={handleStart}
                  disabled={isActive || needsRefresh}
                  lockedMessage={isActive ? 'Scraping…' : 'Refresh the page to start a new search'}
                  guestPreview={isGuestPreview}
                  guided={!!industry}
                  examples={industry ? [industry.keyword] : []}
                  onLockedFeature={(feature) => openSales('feature', feature)}
                />
                </>
                )}

                {!getToken() && !isGuestPreview && (
                  <div className="guest-usage-hint">
                    Log in or create a free account to generate leads, leads aren't available without an account.
                  </div>
                )}

                {errorMsg && <div className="error-banner">{errorMsg}</div>}

                {jobId && (
                  <>
                    <ProgressBar
                      status={status}
                      progress={progress}
                      resultsCount={results.length}
                      targetLeads={targetLeads}
                      unitLabel={leadFocus ? 'leads' : undefined}
                    />

                    {needsRefresh && <RefreshBanner onRefreshClick={handleRefreshClick} />}

                    <div className="actions-row">
                      {isActive && (
                        <button className="btn btn-secondary" onClick={handleCancelClick}>
                          Cancel job
                        </button>
                      )}
                      {isGuestPreview ? (
                        <button type="button" className="btn btn-primary guest-full-access-btn" onClick={() => openSales('limit')}>
                          Get the full lead list
                        </button>
                      ) : (
                        <ExportButton jobId={jobId} disabled={results.length === 0} />
                      )}
                    </div>

                    <ResultsTable results={results} limit={PREVIEW_ROWS} focus={leadFocus} jobId={jobId} />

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

      {industry && <IndustryContent industry={industry} />}
      {industry && <SampleLeadsOffer key={industry.slug} industry={industry.name} />}

      <LeadsModal
        open={showAllLeads}
        onClose={() => setShowAllLeads(false)}
        results={results}
        status={jobId ? status : null}
        progress={progress}
        focus={leadFocus}
        targetLeads={targetLeads}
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

      <LoginGateModal
        open={showLoginGate}
        leadsUsed={guestInfo?.guestLeadsUsed ?? 0}
        onClose={() => setShowLoginGate(false)}
        onCancelScrape={handleLoginGateCancel}
      />

      {isGuestPreview && (
        <GuestPreviewPopup hidden={salesModal.open} onContact={() => openSales('limit')} />
      )}

      <SalesContactModal
        open={salesModal.open}
        variant={salesModal.variant}
        feature={salesModal.feature}
        defaultCountry={lastFormRef.current?.countryName || 'United States'}
        defaultLeads={lastFormRef.current?.customQuery || industry?.name || ''}
        onClose={() => setSalesModal((s) => ({ ...s, open: false }))}
      />

      <HelpGuideModal
        open={showHelpGuide}
        title="How to fill in Custom Query"
        intro="Get leads for any kind of business, not only Shopify stores. Here's what each step does:"
        steps={CUSTOM_QUERY_HELP_STEPS}
        onClose={() => setShowHelpGuide(false)}
      />

      <Footer />
    </motion.div>
  );
}