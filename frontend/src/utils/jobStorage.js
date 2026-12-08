// Persists the currently-running job's id in localStorage (not
// sessionStorage) so it survives:
//   - navigating to the home page / FAQ and coming back to /generate
//   - a full page refresh
//   - closing the tab/browser (or the laptop/phone being shut) and
//     reopening it later, on the SAME device/browser
//
// The scrape itself always keeps running on the backend regardless of the
// frontend (see backend/src/jobs/jobManager.js + scrapeOrchestrator.js) —
// this file only makes sure the UI can find its way back to watching that
// same job instead of losing track of it.

const STORAGE_KEY = 'shopify_leads_active_job_id';

// Custom Query page (CustomQueryPage.jsx) uses its OWN key instead of
// reusing STORAGE_KEY above. Without this, starting a job on one page
// (say /generate) and then opening the other (/custom-query) before it
// finishes — then refreshing either tab — would resume the WRONG job on
// the wrong page (a Shopify search's job id showing up on the Custom
// Query page, or vice versa), since both pages would be reading/writing
// the same single localStorage slot.
export const CUSTOM_QUERY_STORAGE_KEY = 'shopify_leads_custom_query_active_job_id';

export function saveActiveJob(jobId, storageKey = STORAGE_KEY) {
  try {
    if (jobId) {
      localStorage.setItem(storageKey, jobId);
    }
  } catch {
    // localStorage can throw in private-browsing/storage-disabled contexts
    // — resuming a job on reopen is a nice-to-have, never worth crashing
    // the app over.
  }
}

export function getActiveJob(storageKey = STORAGE_KEY) {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function clearActiveJob(storageKey = STORAGE_KEY) {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // fine if it was never set
  }
}

export default { saveActiveJob, getActiveJob, clearActiveJob, CUSTOM_QUERY_STORAGE_KEY };