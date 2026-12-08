import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { downloadExport, exportToGoogleSheet, getSheetsInfo, validateGoogleSheet } from '../api';

// Shown in place of the export menu for VIP accounts (see backend
// config.vipEmails / isVipEmail — the server enforces this too, this is
// just so the UI doesn't offer options that will be rejected).
const VIP_EXPORT_BLOCKED_MESSAGE =
  'Manual export is disabled. Your leads are saved automatically to the shared Google Sheet as soon as a search finishes.';

export default function ExportButton({ jobId, disabled }) {
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  // Where the dropdown should render, computed fresh every time it opens
  // (and kept in sync on scroll/resize while open). This is what fixes the
  // "dropdown gets cut off by the footer when there are few leads" bug:
  // instead of always opening downward from the button (which can run out
  // of viewport space on a short page), we measure the actual space above
  // and below the button and flip the menu upward when there isn't enough
  // room below — same behaviour whether there are 3 leads or 300.
  const [menuStyle, setMenuStyle] = useState(null); // null until positioned

  const positionMenu = useCallback(() => {
    const trigger = triggerRef.current;
    const menuEl = menuRef.current;
    if (!trigger) return;

    const triggerRect = trigger.getBoundingClientRect();
    const menuWidth = 320; // keep in sync with .export-menu width in CSS
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const margin = 12; // breathing room from the viewport edge
    const gap = 10; // space between button and menu

    // Measure real menu height if we have it yet, otherwise fall back to a
    // generous estimate so the first paint still flips correctly.
    const menuHeight = menuEl ? menuEl.offsetHeight : 560;

    const spaceBelow = viewportH - triggerRect.bottom - gap;
    const spaceAbove = triggerRect.top - gap;
    const openUpward = spaceBelow < menuHeight && spaceAbove > spaceBelow;

    let top;
    if (openUpward) {
      // Anchor to the button's top edge, growing upward, but never let it
      // run off the top of the screen — clamp and let it scroll internally.
      top = Math.max(margin, triggerRect.top - gap - menuHeight);
    } else {
      top = triggerRect.bottom + gap;
    }

    // Clamp the available height so the menu is always fully reachable
    // within the viewport instead of extending past the visible screen.
    const maxHeight = openUpward
      ? triggerRect.top - gap - margin
      : viewportH - top - margin;

    // Right-align to the button by default (matches original design),
    // but keep the whole menu on-screen on narrow viewports.
    let left = triggerRect.right - menuWidth;
    left = Math.min(Math.max(left, margin), viewportW - menuWidth - margin);

    setMenuStyle({
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      maxHeight: `${Math.max(maxHeight, 160)}px`,
      overflowY: 'auto',
    });
  }, []);

  // --- "Bring your own Google Sheet" state ---
  // sheetsEnabled: is Google Sheets configured on the backend at all
  // serviceAccountEmail: what the user needs to share THEIR sheet with
  const [sheetsEnabled, setSheetsEnabled] = useState(false);
  const [serviceAccountEmail, setServiceAccountEmail] = useState('');
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  // 'idle' | 'checking' | 'connected' | 'error'
  const [sheetStatus, setSheetStatus] = useState('idle');
  const [sheetStatusMsg, setSheetStatusMsg] = useState('');
  const [connectedSheetUrl, setConnectedSheetUrl] = useState('');
  // Is the currently logged-in user one of the 4 VIP accounts? Comes back
  // from the backend (which knows the real, authoritative list) alongside
  // the rest of /scrape/sheets-info — false for guests and every normal
  // user, who keep every export option exactly as before.
  const [isVip, setIsVip] = useState(false);

  useEffect(() => {
    getSheetsInfo()
      .then((info) => {
        setSheetsEnabled(!!info.enabled);
        setServiceAccountEmail(info.serviceAccountEmail || '');
        setIsVip(!!info.isVip);
      })
      .catch(() => {
        // If this call fails, just hide the "bring your own sheet" input —
        // the Google-sheet export buttons still work off the server's
        // default sheet (or will show a clear error if that isn't set up).
        setSheetsEnabled(false);
      });
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      const clickedTrigger = wrapRef.current && wrapRef.current.contains(e.target);
      const clickedMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!clickedTrigger && !clickedMenu) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  // Position the menu the instant it opens (before paint, so there's no
  // visible jump), then keep it glued to the button on scroll/resize, and
  // re-measure once its real height is known (Google Sheets section etc.
  // can change the height after the first pass).
  useLayoutEffect(() => {
    if (!menuOpen) {
      setMenuStyle(null);
      return;
    }
    positionMenu();
    const reposition = () => positionMenu();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [menuOpen, positionMenu]);

  // Re-measure after the menu's real content (e.g. Google Sheets connect
  // box, success/error banners) has rendered, so the flip decision and
  // max-height use the true height rather than the initial estimate.
  useLayoutEffect(() => {
    if (menuOpen) positionMenu();
  }, [menuOpen, sheetsEnabled, sheetStatus, sheetStatusMsg, positionMenu]);

  const handleConnectSheet = async () => {
    const url = sheetUrlInput.trim();
    if (!url) return;
    setSheetStatus('checking');
    setSheetStatusMsg('');
    try {
      const result = await validateGoogleSheet(url);
      setSheetStatus('connected');
      setConnectedSheetUrl(url);
      setSheetStatusMsg(`✓ Connected: ${result.title}`);
    } catch (err) {
      setSheetStatus('error');
      setConnectedSheetUrl('');
      setSheetStatusMsg(err?.response?.data?.error || err.message || 'Could not connect to that sheet.');
    }
  };

  const handleSheetUrlChange = (e) => {
    setSheetUrlInput(e.target.value);
    // Any edit invalidates a previous "connected" check — re-validate on
    // next "Connect" click rather than silently exporting to a stale sheet.
    if (sheetStatus !== 'idle') {
      setSheetStatus('idle');
      setSheetStatusMsg('');
      setConnectedSheetUrl('');
    }
  };

  // destination: "excel" -> downloads a .xlsx file
  //              "sheet" -> pushes the rows into a Google Sheet
  // mode: "all" -> every store found, including rows with no phone/email
  //       "numbers" -> only stores where a phone number was found
  const runExport = async (destination, mode) => {
    if (!jobId || isExporting || isVip) return;

    // If the user typed a sheet link but never clicked "Connect" (or edited
    // it after connecting), validate it now rather than exporting to the
    // wrong place or failing with a confusing server error.
    if (destination === 'sheet' && sheetUrlInput.trim() && sheetStatus !== 'connected') {
      await handleConnectSheet();
      if (sheetStatus === 'error') return;
    }

    setMenuOpen(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsExporting(true);
    try {
      if (destination === 'sheet') {
        const targetSheetUrl = sheetUrlInput.trim() ? connectedSheetUrl || sheetUrlInput.trim() : null;
        const result = await exportToGoogleSheet(jobId, mode, targetSheetUrl);
        setSuccessMsg(`Exported ${result.rowCount} row${result.rowCount === 1 ? '' : 's'} to your Google sheet.`);
      } else {
        await downloadExport(jobId, mode);
      }
    } catch (err) {
      const serverMsg = err?.response?.data?.error;
      setErrorMsg(serverMsg || err.message || 'Failed to export. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  // --- VIP "why is export disabled" info popover ---
  // The message used to render as an always-visible ~280px note box below
  // the Export button. That box's width forced its flex column wrapper
  // (.export-button-wrap) to be just as wide, which pushed the actual
  // Export button — right-aligned inside that wide column — far away from
  // the "Cancel job" button next to it, even though they're adjacent flex
  // siblings. Swapping the note for a small icon + click-to-open tooltip
  // removes that wide, always-present element from the layout, so Export
  // sits at its natural (small) width right next to Cancel job.
  const [vipInfoOpen, setVipInfoOpen] = useState(false);
  const vipInfoRef = useRef(null);

  useEffect(() => {
    if (!vipInfoOpen) return;
    const handleClickOutside = (e) => {
      if (vipInfoRef.current && !vipInfoRef.current.contains(e.target)) {
        setVipInfoOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [vipInfoOpen]);

  return (
    <div className="export-button-wrap" ref={wrapRef}>
      <div className="export-btn-row">
        <button
          ref={triggerRef}
          className="btn btn-export"
          onClick={() => setMenuOpen((open) => (isVip ? false : !open))}
          disabled={disabled || isExporting || isVip}
        >
          {isExporting ? 'Exporting…' : '⬇ Export'}
        </button>

        {isVip && (
          <div className="export-info-wrap" ref={vipInfoRef}>
            <button
              type="button"
              className="export-info-icon"
              aria-label="Why is manual export disabled?"
              onClick={() => setVipInfoOpen((open) => !open)}
            >
              i
            </button>
            {vipInfoOpen && (
              <div className="export-info-tooltip" role="tooltip">
                {VIP_EXPORT_BLOCKED_MESSAGE}
              </div>
            )}
          </div>
        )}
      </div>


      {!isVip && menuOpen && createPortal(
        <div
          ref={menuRef}
          className="export-menu"
          style={menuStyle ? { ...menuStyle, visibility: 'visible' } : { visibility: 'hidden' }}
        >
          <div className="export-menu-section-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18M9 21V9" />
            </svg>
            Excel sheet
          </div>
          <button type="button" className="export-menu-option" onClick={() => runExport('excel', 'all')}>
            <span className="export-menu-option-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                <path d="M7 10l5 5 5-5" />
                <path d="M12 15V3" />
              </svg>
            </span>
            <span className="export-menu-option-text">
              <span className="export-menu-option-title">Save All Data</span>
              <span className="export-menu-option-sub">Every store found, including rows with no phone/email</span>
            </span>
          </button>
          <button type="button" className="export-menu-option" onClick={() => runExport('excel', 'numbers')}>
            <span className="export-menu-option-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z" />
              </svg>
            </span>
            <span className="export-menu-option-text">
              <span className="export-menu-option-title">Save Data with Numbers Only</span>
              <span className="export-menu-option-sub">Only stores where a phone number was found</span>
            </span>
          </button>

          <div className="export-menu-divider" />

          <div className="export-menu-section-label export-menu-section-label-sheet">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
              <path d="M14 2v6h6" />
              <path d="M8 13h8M8 17h8M8 9h1" />
            </svg>
            Google sheet
          </div>

          {sheetsEnabled && (
            <div className="export-menu-sheet-connect">
              <input
                type="text"
                className="export-menu-sheet-input"
                placeholder="Paste your Google Sheet link"
                value={sheetUrlInput}
                onChange={handleSheetUrlChange}
                onClick={(e) => e.stopPropagation()}
              />
              <button
                type="button"
                className="export-menu-sheet-connect-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleConnectSheet();
                }}
                disabled={!sheetUrlInput.trim() || sheetStatus === 'checking'}
              >
                {sheetStatus === 'checking' ? 'Checking…' : 'Connect'}
              </button>
              <div className="export-menu-sheet-hint">
                Share the sheet with <strong>{serviceAccountEmail}</strong> (Editor access) first, then paste its
                link here. Leave this blank to use the app's default sheet instead.
              </div>
              {sheetStatus === 'connected' && <div className="success-banner">{sheetStatusMsg}</div>}
              {sheetStatus === 'error' && <div className="error-banner">{sheetStatusMsg}</div>}
            </div>
          )}

          <button type="button" className="export-menu-option export-menu-option-sheet" onClick={() => runExport('sheet', 'all')}>
            <span className="export-menu-option-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                <path d="M7 10l5 5 5-5" />
                <path d="M12 15V3" />
              </svg>
            </span>
            <span className="export-menu-option-text">
              <span className="export-menu-option-title">Save All Data</span>
              <span className="export-menu-option-sub">Every store found, including rows with no phone/email</span>
            </span>
          </button>
          <button type="button" className="export-menu-option export-menu-option-sheet" onClick={() => runExport('sheet', 'numbers')}>
            <span className="export-menu-option-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z" />
              </svg>
            </span>
            <span className="export-menu-option-text">
              <span className="export-menu-option-title">Save Data with Numbers Only</span>
              <span className="export-menu-option-sub">Only stores where a phone number was found</span>
            </span>
          </button>
        </div>,
        document.body
      )}

      {errorMsg && <div className="error-banner">{errorMsg}</div>}
      {successMsg && <div className="success-banner">{successMsg}</div>}
    </div>
  );
}