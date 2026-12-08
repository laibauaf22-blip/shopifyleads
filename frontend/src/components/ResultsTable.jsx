import React from 'react';

// `limit` (optional): when passed, only the first N rows are rendered.
// Used on the generator page to show a short 10-row preview instead of
// dumping the entire scrape result inline. The full list is shown
// separately in the LeadsModal ("Show more leads" view).
export default function ResultsTable({ results, limit }) {
  if (!results || results.length === 0) {
    return <div className="empty-state">No stores scraped yet. Start a search above.</div>;
  }

  const rows = typeof limit === 'number' ? results.slice(0, limit) : results;

  // Only added when the job actually used the optional ZIP-codes batch
  // search — a normal single-Town/no-location search shows the table
  // exactly as it always has, no empty extra column.
  const showZipColumn = results.some((store) => store.discoveryZip || (store.discoveryZips && store.discoveryZips.length));

  return (
    <div className="table-wrapper">
      <table className={`results-table${showZipColumn ? ' has-zip' : ''}`}>
        <thead>
          <tr>
            <th>Store Name</th>
            <th>Website</th>
            <th>Phone Number</th>
            <th>Email Address</th>
            {showZipColumn && <th>ZIP Code</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((store, idx) => (
            <tr key={`${store.websiteUrl}-${idx}`}>
              <td className="cell-strong">{store.storeName}</td>
              <td>
                <a href={store.websiteUrl} target="_blank" rel="noopener noreferrer">
                  {store.websiteUrl.replace(/^https?:\/\//, '')}
                </a>
              </td>
              <td
                className={store.phoneNumber === 'Not found' ? 'cell-muted' : ''}
                title={store.phoneSource ? `Source: ${store.phoneSource}` : undefined}
              >
                {store.phoneNumber}
                {store.phoneNumberIsBestGuess && store.phoneNumber !== 'Not found' && (
                  <span className="badge-best-guess" title="No number matching the searched country was found — this is the store's own number, but for a different country.">
                    {' '}(other country)
                  </span>
                )}
              </td>
              <td
                className={store.email === 'Not found' ? 'cell-muted' : ''}
                title={store.emailSource ? `Source: ${store.emailSource}` : undefined}
              >
                {store.email}
              </td>
              {showZipColumn && (
                <td title={store.discoveryZips?.length > 1 ? `Also found via: ${store.discoveryZips.join(', ')}` : undefined}>
                  {store.discoveryZip || '—'}
                  {store.discoveryZips?.length > 1 && (
                    <span className="badge-best-guess"> +{store.discoveryZips.length - 1}</span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}