import React, { useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import ResultsTable from './ResultsTable.jsx';
import ProgressBar from './ProgressBar.jsx';

const MIN_THUMB = 36;

// Full-screen "all leads" view opened from the "Show more leads" button on
// the generator page. Renders the complete (unlimited) results table plus
// a thin, custom, on-theme slide-scrollbar on the right edge of the panel
// instead of the browser's default scrollbar — dragging it (or scrolling
// the list normally) scrolls the leads list beneath it.
//
// `status` / `progress` (optional): the same live scrape status shown on
// the generator card behind this modal — passed straight through to the
// same ProgressBar component so the modal shows the "Scraping stores…"
// bar too instead of only the table.
//
// Perf note: the thumb's size/position and the "is dragging" look are
// updated directly on the DOM node via refs (not React state). With a
// long results table, calling setState on every pointermove/scroll event
// re-renders the whole tree on every frame — under a fast drag that piles
// up faster than the browser can paint, which is what caused the list to
// go blank for a moment. Touching the DOM node directly bypasses React
// entirely for this, so dragging stays smooth no matter how large the
// results list gets.
export default function LeadsModal({ open, onClose, results, status, progress, focus = null, targetLeads = null, jobId = null }) {
  const scrollRef = useRef(null);
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  const dragRef = useRef(null); // { startY, startScrollTop } while actively dragging
  const rafRef = useRef(null);

  const applyThumb = useCallback((height, top) => {
    const el = thumbRef.current;
    if (!el) return;
    el.style.height = `${height}px`;
    el.style.transform = `translateY(${top}px) translateX(-50%)`;
  }, []);

  const recalcThumb = useCallback(() => {
    const scrollEl = scrollRef.current;
    const trackEl = trackRef.current;
    if (!scrollEl || !trackEl) return;

    const { scrollHeight, clientHeight, scrollTop } = scrollEl;
    const trackHeight = trackEl.clientHeight;

    if (scrollHeight <= clientHeight) {
      applyThumb(trackHeight, 0);
      return;
    }

    const rawHeight = (clientHeight / scrollHeight) * trackHeight;
    const height = Math.max(MIN_THUMB, rawHeight);
    const maxTop = trackHeight - height;
    const scrollRatio = scrollTop / (scrollHeight - clientHeight);
    applyThumb(height, maxTop * scrollRatio);
  }, [applyThumb]);

  // Coalesce bursts of scroll/pointermove events into at most one thumb
  // update per animation frame, instead of one per raw event.
  const scheduleRecalc = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      recalcThumb();
    });
  }, [recalcThumb]);

  // Recalc whenever the modal opens or the underlying data changes.
  useLayoutEffect(() => {
    if (!open) return;
    recalcThumb();
    window.addEventListener('resize', scheduleRecalc);
    return () => window.removeEventListener('resize', scheduleRecalc);
  }, [open, results, recalcThumb, scheduleRecalc]);

  useEffect(() => () => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
  }, []);

  // Lock page scroll + allow Escape to close while the modal is open.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const handleThumbPointerDown = (e) => {
    e.preventDefault();
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;
    dragRef.current = { startY: e.clientY, startScrollTop: scrollEl.scrollTop };
    thumbRef.current?.classList.add('is-dragging');

    const onMove = (moveEvent) => {
      const trackEl = trackRef.current;
      if (!scrollEl || !trackEl || !dragRef.current) return;

      const { scrollHeight, clientHeight } = scrollEl;
      const trackHeight = trackEl.clientHeight;
      const thumbHeight = Math.max(MIN_THUMB, (clientHeight / scrollHeight) * trackHeight);
      const maxThumbTravel = trackHeight - thumbHeight;
      if (maxThumbTravel <= 0) return;

      const deltaY = moveEvent.clientY - dragRef.current.startY;
      const scrollableDistance = scrollHeight - clientHeight;
      const deltaScroll = (deltaY / maxThumbTravel) * scrollableDistance;

      // Directly setting scrollTop (not scrollBy/smooth-scroll) keeps this
      // 1:1 with pointer position even during very fast drags.
      scrollEl.scrollTop = dragRef.current.startScrollTop + deltaScroll;
      scheduleRecalc();
    };

    const onUp = () => {
      dragRef.current = null;
      thumbRef.current?.classList.remove('is-dragging');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Clicking empty track space jumps the thumb (and scroll) to that point.
  const handleTrackClick = (e) => {
    if (e.target !== trackRef.current) return; // ignore clicks that started on the thumb
    const scrollEl = scrollRef.current;
    const trackEl = trackRef.current;
    if (!scrollEl || !trackEl) return;

    const { scrollHeight, clientHeight } = scrollEl;
    const trackHeight = trackEl.clientHeight;
    const thumbHeight = Math.max(MIN_THUMB, (clientHeight / scrollHeight) * trackHeight);
    const rect = trackEl.getBoundingClientRect();
    const clickY = e.clientY - rect.top - thumbHeight / 2;
    const maxThumbTravel = trackHeight - thumbHeight;
    const ratio = Math.min(1, Math.max(0, clickY / maxThumbTravel));

    scrollEl.scrollTop = ratio * (scrollHeight - clientHeight);
    scheduleRecalc();
  };

  if (!open) return null;

  return (
    <div className="leads-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="leads-modal" role="dialog" aria-modal="true" aria-label="All scraped leads">
        <div className="leads-modal-header">
          <div className="leads-modal-title">
            <span className="leads-modal-dot" aria-hidden="true" />
            All Leads
            <span className="leads-modal-count">{results.length} found</span>
          </div>
          <button className="leads-modal-close" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        {status && (
          <div className="leads-modal-progress">
            <ProgressBar status={status} progress={progress} resultsCount={results.length} targetLeads={targetLeads} unitLabel={focus ? 'leads' : undefined} />
          </div>
        )}

        <div className="leads-modal-body">
          <div className="leads-modal-scroll" ref={scrollRef} onScroll={scheduleRecalc}>
            <ResultsTable results={results} focus={focus} jobId={jobId} />
          </div>

          <div className="leads-modal-trackwrap">
            <div className="leads-modal-track" ref={trackRef} onMouseDown={handleTrackClick}>
              <div
                className="leads-modal-thumb"
                ref={thumbRef}
                onPointerDown={handleThumbPointerDown}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}