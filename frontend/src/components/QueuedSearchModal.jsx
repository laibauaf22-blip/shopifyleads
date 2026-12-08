import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import SearchForm from './SearchForm.jsx';
import { getQueuedSearches, addQueuedSearch, removeQueuedSearch } from '../api';
import './queuedSearch.css';

// ---------------------------------------------------------------------------
// Optional "Queue" feature for the Leads page.
//
// The user can line up an extra Shopify search while another one is running.
// It is stored on the server and starts BY ITSELF a few minutes (default 10)
// after the user's current search finishes — even if this tab is closed.
// Nothing here is required: the normal "Start Scraping" flow is untouched.
// ---------------------------------------------------------------------------

const ACTIVE_JOB_STATUSES = ['running', 'pending', 'searching', 'scraping'];

function describeError(err) {
  return err?.response?.data?.error || err?.message || 'Something went wrong. Please try again.';
}

// Polls the queue so the small badge on the trigger button (and the popup
// list) stay fresh. Pauses while the browser tab is hidden. Pass a shorter
// interval while the popup is open.
export function useQueuedSearches(enabled, intervalMs = 30000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const next = await getQueuedSearches();
      setData(next);
      setError('');
    } catch (err) {
      setError(describeError(err));
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [enabled, intervalMs, refresh]);

  return { data, error, refresh };
}

// Slim full-width bar placed right under the "Start Scraping" button.
export function QueuedSearchTrigger({ onClick, pendingCount = 0 }) {
  return (
    <button
      type="button"
      className="qs-trigger"
      onClick={onClick}
      title="Queue a search to start automatically after your current one"
      aria-label="Open search queue"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      <span className="qs-trigger-text">
        Queue another search
        <small>Optional: starts by itself after this one finishes</small>
      </span>
      {pendingCount > 0 && <span className="qs-trigger-badge">{pendingCount} waiting</span>}
    </button>
  );
}

function formatClock(dateLike) {
  try {
    return new Date(dateLike).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function scheduleHint(queue, hasWaiting) {
  if (!hasWaiting || !queue) return '';
  const delay = queue.delayMinutes ?? 10;
  const delayText = delay > 0 ? `${delay} minute${delay === 1 ? '' : 's'} after` : 'as soon as';
  if (queue.hasActiveJob) {
    return `Your current search is still running. The next waiting search starts ${delayText} it finishes.`;
  }
  if (queue.cooldownEndsAt && new Date(queue.cooldownEndsAt).getTime() > Date.now()) {
    return `Next waiting search starts at about ${formatClock(queue.cooldownEndsAt)}.`;
  }
  return 'Next waiting search starts within a minute.';
}

function statusOf(item) {
  if (item.status === 'pending') return { text: 'Waiting', tone: 'wait' };
  if (item.status === 'starting') return { text: 'Starting…', tone: 'run' };
  if (item.status === 'failed') return { text: 'Failed', tone: 'bad' };
  // status === 'started' -> follow the real job
  if (!item.jobStatus || ACTIVE_JOB_STATUSES.includes(item.jobStatus)) {
    return { text: item.leadsFound ? `Running · ${item.leadsFound} leads` : 'Running', tone: 'run' };
  }
  if (item.jobStatus === 'completed') return { text: `Done · ${item.leadsFound ?? 0} leads`, tone: 'ok' };
  if (item.jobStatus === 'cancelled') return { text: 'Cancelled', tone: 'bad' };
  return { text: 'Failed', tone: 'bad' };
}

/**
 * Props
 *   open, onClose
 *   queue      — object from useQueuedSearches().data
 *   onRefresh  — useQueuedSearches().refresh
 *   canShowResults / onShowResults(jobId) — optional: lets the user load a
 *                started queued search into the Leads page.
 */
export default function QueuedSearchModal({ open, onClose, queue, onRefresh, canShowResults = false, onShowResults }) {
  const [tab, setTab] = useState('queue');
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState(null); // { type: 'ok' | 'error', text }
  const [removingId, setRemovingId] = useState(null);

  const items = queue?.items || [];
  const waitingCount = items.filter((i) => i.status === 'pending' || i.status === 'starting').length;
  const maxPending = queue?.maxPending ?? 5;

  // Fresh view each time it opens: land on "Add" when nothing is queued yet.
  useEffect(() => {
    if (!open) return;
    setNotice(null);
    setTab(items.length === 0 ? 'add' : 'queue');
    onRefresh?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Escape closes (unless the ZIP editor on top of this popup is open),
  // and page scroll is locked while open — same pattern as ConfirmModal.
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('.zip-edit-modal')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const handleAdd = async (formValues) => {
    if (adding) return;
    setAdding(true);
    setNotice(null);
    try {
      await addQueuedSearch(formValues);
      await onRefresh?.();
      setTab('queue');
      setNotice({ type: 'ok', text: 'Added to the queue. It will start by itself — you can close this page.' });
    } catch (err) {
      setNotice({ type: 'error', text: describeError(err) });
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (id) => {
    setRemovingId(id);
    setNotice(null);
    try {
      await removeQueuedSearch(id);
      await onRefresh?.();
    } catch (err) {
      setNotice({ type: 'error', text: describeError(err) });
    } finally {
      setRemovingId(null);
    }
  };

  const hint = scheduleHint(queue, waitingCount > 0);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="qs-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="qs-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Search queue"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="qs-header">
              <div>
                <div className="qs-title">Search queue</div>
                <div className="qs-sub">
                  Optional. Add one more search and it starts by itself
                  {(queue?.delayMinutes ?? 10) > 0 ? ` ${queue?.delayMinutes ?? 10} minutes` : ''} after your current
                  search finishes — even if you close this page.
                </div>
              </div>
              <button type="button" className="qs-close" onClick={onClose} aria-label="Close">
                ×
              </button>
            </div>

            <div className="qs-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'queue'}
                className={`qs-tab${tab === 'queue' ? ' active' : ''}`}
                onClick={() => setTab('queue')}
              >
                Queue
                {waitingCount > 0 && <span className="qs-tab-count">{waitingCount}</span>}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'add'}
                className={`qs-tab${tab === 'add' ? ' active' : ''}`}
                onClick={() => setTab('add')}
              >
                + Add a search
              </button>
            </div>

            <div className="qs-body">
              {notice && <div className={`qs-notice qs-notice-${notice.type}`}>{notice.text}</div>}

              {tab === 'queue' && (
                <>
                  {hint && <div className="qs-hint">{hint}</div>}

                  {items.length === 0 ? (
                    <div className="qs-empty">
                      Nothing in the queue yet.
                      <button type="button" className="qs-link" onClick={() => setTab('add')}>
                        Add a search
                      </button>
                    </div>
                  ) : (
                    <ul className="qs-list">
                      {items.map((item) => {
                        const st = statusOf(item);
                        const isWaiting = item.status === 'pending';
                        const waitingPosition = isWaiting
                          ? items.filter((i) => i.status === 'pending').findIndex((i) => i.id === item.id) + 1
                          : null;
                        return (
                          <li key={item.id} className="qs-item">
                            <div className="qs-item-main">
                              <div className="qs-item-label">{item.label}</div>
                              <div className="qs-item-meta">
                                <span className={`qs-chip qs-chip-${st.tone}`}>{st.text}</span>
                                {waitingPosition && <span className="qs-item-pos">#{waitingPosition} in line</span>}
                                {item.status === 'failed' && item.error && (
                                  <span className="qs-item-error">{item.error}</span>
                                )}
                              </div>
                            </div>
                            <div className="qs-item-actions">
                              {item.status === 'started' && item.jobId && onShowResults && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-compact"
                                  disabled={!canShowResults}
                                  title={
                                    canShowResults
                                      ? 'Load this search into the Leads page'
                                      : 'Available when no search is running on this page'
                                  }
                                  onClick={() => onShowResults(item.jobId)}
                                >
                                  Show results
                                </button>
                              )}
                              {item.status !== 'starting' && (
                                <button
                                  type="button"
                                  className="qs-remove"
                                  onClick={() => handleRemove(item.id)}
                                  disabled={removingId === item.id}
                                  aria-label={isWaiting ? 'Remove from queue' : 'Clear from list'}
                                  title={isWaiting ? 'Remove from queue' : 'Clear from list'}
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="qs-foot-note">
                    Up to {maxPending} searches can wait at once. Leads from a queued search are saved automatically,
                    same as a normal search.
                  </div>
                </>
              )}

              {tab === 'add' && (
                <>
                  {waitingCount >= maxPending ? (
                    <div className="qs-notice qs-notice-error">
                      The queue is full ({maxPending}). Remove one from the Queue tab to add another.
                    </div>
                  ) : (
                    <div className="gen-card qs-form-card">
                      <div className="gen-card-inner">
                        <SearchForm
                          onSubmit={handleAdd}
                          disabled={adding}
                          lockedMessage="Adding…"
                          submitLabel="Add to queue"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}