import React from 'react';

const STATUS_LABELS = {
  pending: 'Queued…',
  searching: 'Searching…',
  scraping: 'Scraping stores…',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export default function ProgressBar({ status, progress, resultsCount }) {
  const {
    searchPagesScraped,
    totalSearchPages,
    totalUrlsFound,
    storesProcessed,
    totalToProcess,
    currentStoreUrl,
    searchProviderFailed,
    totalZipCodes,
    completedZipCodes,
    zipProgress,
  } = progress || {};

  const isZipBatch = totalZipCodes > 0;

  const percent =
    status === 'scraping' && totalToProcess > 0
      ? Math.min(100, Math.round((storesProcessed / totalToProcess) * 100))
      : status === 'searching'
      ? isZipBatch
        ? Math.min(50, Math.round(((completedZipCodes || 0) / totalZipCodes) * 50))
        : totalSearchPages
        ? Math.min(100, Math.round(((searchPagesScraped || 0) / totalSearchPages) * 50))
        : Math.min(45, (searchPagesScraped || 0) * 2) // auto mode: creep the bar as pages come in
      : status === 'completed'
      ? 100
      : 0;

  const ZIP_STATUS_ICON = {
    waiting: '□',
    running: '●',
    completed: '✓',
    failed: '✕',
    skipped: '–',
  };

  return (
    <div className="progress-panel">
      <div className="progress-header">
        <span className={`status-badge status-${status}`}>{STATUS_LABELS[status] || status}</span>
        <span className="results-count">{resultsCount} stores found</span>
      </div>

      <div className="progress-bar-track">
        <div className="progress-bar-fill" style={{ width: `${percent}%` }} />
      </div>

      <div className="progress-meta">
        {status === 'searching' && isZipBatch && (
          <span>
            Searching ZIP codes: {completedZipCodes || 0}/{totalZipCodes} done · {totalUrlsFound || 0} candidate
            URLs found so far
          </span>
        )}
        {status === 'searching' && !isZipBatch && (
          <span>
            Search page {searchPagesScraped || 0}
            {totalSearchPages ? `/${totalSearchPages}` : ' (scanning all available pages)'} · {totalUrlsFound || 0}{' '}
            candidate URLs found
          </span>
        )}
        {status === 'scraping' && (
          <span>
            Processed {storesProcessed || 0}/{totalToProcess || 0} stores
            {currentStoreUrl ? ` · currently: ${currentStoreUrl}` : ''}
          </span>
        )}
        {status === 'completed' && <span>Scrape finished successfully.</span>}
        {status === 'failed' && <span>Something went wrong during scraping.</span>}
      </div>

      {isZipBatch && zipProgress && Object.keys(zipProgress).length > 0 && (
        <div className="zip-progress-grid">
          {Object.entries(zipProgress).map(([zip, info]) => (
            <span key={zip} className={`zip-progress-pill zip-progress-${info.status}`} title={info.error || ''}>
              <span className="zip-progress-icon">{ZIP_STATUS_ICON[info.status] || '□'}</span>
              <span className="zip-progress-zip">ZIP {zip}</span>
              {info.status === 'completed' && (
                <span className="zip-progress-count">· {info.leads} lead{info.leads === 1 ? '' : 's'} found</span>
              )}
            </span>
          ))}
        </div>
      )}

      {searchProviderFailed && (
        <div className="blocked-warning">
          ⚠️ The search provider returned an error partway through (e.g. daily quota exceeded). Results may be
          incomplete, check the backend logs, or try again after your quota resets.
        </div>
      )}
    </div>
  );
}