import React from 'react';

// Shown inside .gen-card once a job reaches a final state (completed /
// failed / cancelled). The rest of the search form is locked (see
// LeadsPage.jsx -> needsRefresh) until the user explicitly refreshes, so
// this is the only way forward — hence the icon button *and* the message
// both trigger the same confirm popup (LeadsPage renders it via
// ConfirmModal), not a silent auto-refresh.
export default function RefreshBanner({ onRefreshClick }) {
  return (
    <div className="refresh-banner" role="status">
      <div className="refresh-banner-text">
        <strong>Scrape complete.</strong> Save your data before refreshing, then refresh the page to start a new
        search.
      </div>
      <button type="button" className="refresh-banner-btn" onClick={onRefreshClick}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="23 4 23 10 17 10" />
          <polyline points="1 20 1 14 7 14" />
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
        </svg>
        Refresh page
      </button>
    </div>
  );
}