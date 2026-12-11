import React, { useState } from 'react';
import './leadType.css';
import './leadInsights.css';
import { getToken } from '../utils/auth.js';
import useLeadEnrichments, { domainOf } from '../hooks/useLeadEnrichments.js';
import LeadInsightsDrawer, { statusText } from './LeadInsightsDrawer.jsx';

// Same rules as the backend's leadFocusService.js — a value counts only if
// the scraper really found it (not the "Not found" placeholder), and an
// "other country" best-guess phone doesn't count as a real phone.
function hasPhone(store) {
  const v = typeof store?.phoneNumber === 'string' ? store.phoneNumber.trim() : '';
  return !!v && v.toLowerCase() !== 'not found' && !store.phoneNumberIsBestGuess;
}
function hasEmail(store) {
  const v = typeof store?.email === 'string' ? store.email.trim() : '';
  return !!v && v.toLowerCase() !== 'not found';
}
function focusScore(store, focus) {
  const p = hasPhone(store) ? 1 : 0;
  const e = hasEmail(store) ? 1 : 0;
  if (focus === 'phone') return p * 2 + e;
  if (focus === 'email') return e * 2 + p;
  return p + e;
}

// Orders leads so the ones that best fit the chosen Custom Query section come
// first (e.g. for calling: phone + email, then phone only). Stable — leads
// with the same score keep the order they were found in.
export function sortResultsByFocus(results, focus) {
  if (!focus || !Array.isArray(results)) return results;
  return results
    .map((s, i) => ({ s, i, score: focusScore(s, focus) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.s);
}

// "Insights" cell: live AI-analysis status of a Mature lead. Click opens the
// detail drawer.
function InsightsCell({ store, info, aiEnabled, onOpen }) {
  const mature = hasPhone(store) && hasEmail(store);
  if (!info) {
    if (mature && aiEnabled !== false) {
      return (
        <td className="col-insights">
          <span className="li-badge li-badge-pending">Queued</span>
        </td>
      );
    }
    return <td className="col-insights cell-muted">—</td>;
  }
  const status = info.status;
  const busy = status === 'running' || status === 'retrying';
  const label =
    status === 'done' || status === 'partial'
      ? 'View insights'
      : status === 'failed'
        ? 'Failed · details'
        : statusText(status);
  return (
    <td className="col-insights">
      <button
        type="button"
        className={`li-badge li-badge-${status === 'retrying' ? 'running' : status}`}
        onClick={() => onOpen(info)}
        title={info.error || undefined}
      >
        {busy && <span className="li-spin" aria-hidden="true" />}
        {label}
        {(status === 'done' || status === 'partial') && typeof info.confidence === 'number' && (
          <span className="li-pct">{info.confidence}%</span>
        )}
      </button>
    </td>
  );
}

// `limit` (optional): when passed, only the first N rows are rendered.
// Used on the generator page to show a short 10-row preview instead of
// dumping the entire scrape result inline. The full list is shown
// separately in the LeadsModal ("Show more leads" view).
//
// `focus` (optional, Custom Query page only): 'phone' | 'email' | 'mature'.
// Every column is still shown; the focus column is marked, rows are sorted
// by it, and for email marketing the Email column comes before Phone.
// `jobId` (optional, logged-in users only): turns on the "Insights" column
// that shows the live AI analysis (owner, socials, drawbacks...) of Mature
// leads — see hooks/useLeadEnrichments.js and LeadInsightsDrawer.jsx.
export default function ResultsTable({ results, limit, focus = null, jobId = null }) {
  const loggedIn = !!getToken();
  const insights = useLeadEnrichments(jobId, !!jobId && loggedIn, results?.length || 0);
  const [openLead, setOpenLead] = useState(null); // { leadId, storeName }

  if (!results || results.length === 0) {
    return (
      <div className="empty-state">
        {focus ? 'No leads yet. Start a search above.' : 'No stores scraped yet. Start a search above.'}
      </div>
    );
  }

  const ordered = sortResultsByFocus(results, focus);
  const rows = typeof limit === 'number' ? ordered.slice(0, limit) : ordered;

  // Only added when the job actually used the optional ZIP-codes batch
  // search — a normal single-Town/no-location search shows the table
  // exactly as it always has, no empty extra column.
  const showZipColumn = results.some((store) => store.discoveryZip || (store.discoveryZips && store.discoveryZips.length));

  // Insights column: only for logged-in users with a job, and only once at
  // least one lead is Mature (or already has insights) and AI is not off.
  const showInsights =
    !!jobId &&
    loggedIn &&
    insights.aiEnabled !== false &&
    results.some((store) => (hasPhone(store) && hasEmail(store)) || insights.byDomain[domainOf(store.websiteUrl)]);

  const phoneFocus = focus === 'phone' || focus === 'mature';
  const emailFocus = focus === 'email' || focus === 'mature';
  const emailFirst = focus === 'email';

  const phoneHeader = (
    <th key="phone" className={phoneFocus ? 'col-focus' : undefined}>
      Phone Number
    </th>
  );
  const emailHeader = (
    <th key="email" className={emailFocus ? 'col-focus' : undefined}>
      Email Address
    </th>
  );

  const phoneCell = (store) => (
    <td
      key="phone"
      className={[store.phoneNumber === 'Not found' ? 'cell-muted' : '', phoneFocus ? 'col-focus' : ''].filter(Boolean).join(' ') || undefined}
      title={store.phoneSource ? `Source: ${store.phoneSource}` : undefined}
    >
      {store.phoneNumber}
      {store.phoneNumberIsBestGuess && store.phoneNumber !== 'Not found' && (
        <span className="badge-best-guess" title="No number matching the searched country was found — this is the store's own number, but for a different country.">
          {' '}(other country)
        </span>
      )}
    </td>
  );
  const emailCell = (store) => (
    <td
      key="email"
      className={[store.email === 'Not found' ? 'cell-muted' : '', emailFocus ? 'col-focus' : ''].filter(Boolean).join(' ') || undefined}
      title={store.emailSource ? `Source: ${store.emailSource}` : undefined}
    >
      {store.email}
    </td>
  );

  const tableClass = ['results-table', showZipColumn ? 'has-zip' : '', showInsights ? 'has-insights' : '', focus ? `focus-${focus}` : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className="table-wrapper">
      <table className={tableClass}>
        <thead>
          <tr>
            <th>{focus ? 'Business Name' : 'Store Name'}</th>
            <th>Website</th>
            {emailFirst ? [emailHeader, phoneHeader] : [phoneHeader, emailHeader]}
            {showZipColumn && <th>ZIP Code</th>}
            {showInsights && <th className="col-insights">Insights</th>}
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
              {emailFirst ? [emailCell(store), phoneCell(store)] : [phoneCell(store), emailCell(store)]}
              {showZipColumn && (
                <td title={store.discoveryZips?.length > 1 ? `Also found via: ${store.discoveryZips.join(', ')}` : undefined}>
                  {store.discoveryZip || '—'}
                  {store.discoveryZips?.length > 1 && (
                    <span className="badge-best-guess"> +{store.discoveryZips.length - 1}</span>
                  )}
                </td>
              )}
              {showInsights && (
                <InsightsCell
                  store={store}
                  info={insights.byDomain[domainOf(store.websiteUrl)]}
                  aiEnabled={insights.aiEnabled}
                  onOpen={(info) => setOpenLead({ leadId: info.leadId, storeName: store.storeName })}
                />
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {openLead && (
        <LeadInsightsDrawer
          leadId={openLead.leadId}
          storeName={openLead.storeName}
          onClose={() => setOpenLead(null)}
          onChanged={insights.reload}
        />
      )}
    </div>
  );
}