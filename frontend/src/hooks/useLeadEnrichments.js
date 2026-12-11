import { useCallback, useEffect, useRef, useState } from 'react';
import { getJobEnrichments } from '../api';
import { getSocket } from '../socket';

// Same rule as the backend's dedupe.js normalizeDomain(): the table matches a
// scraped store to its enrichment row by this key.
export function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return String(url || '').toLowerCase();
  }
}

const ACTIVE = new Set(['pending', 'running', 'retrying']);

/**
 * Live AI-insight status for every Mature lead of one job.
 *  - loads the short rows from GET /api/leads/enrichment?jobId=...
 *  - updates instantly from the 'lead:enriching' / 'lead:enriched' socket
 *    events (the page already joins the job's socket room)
 *  - falls back to polling every 10s while anything is still queued/running,
 *    so it also works when sockets are unavailable (e.g. Vercel)
 *  - re-checks (debounced) when new leads arrive in the table
 */
export default function useLeadEnrichments(jobId, enabled, resultsCount = 0) {
  const [state, setState] = useState({ aiEnabled: null, byDomain: {} });
  const jobRef = useRef(jobId);
  jobRef.current = jobId;

  const load = useCallback(async () => {
    if (!jobId || !enabled) return;
    try {
      const data = await getJobEnrichments(jobId);
      if (jobRef.current !== jobId) return;
      const byDomain = {};
      (data.items || []).forEach((item) => {
        byDomain[item.websiteDomain] = item;
      });
      setState({ aiEnabled: !!data.aiEnabled, byDomain });
    } catch {
      /* insights are optional — never break the table */
    }
  }, [jobId, enabled]);

  // New job (or logged out) -> start clean, then load.
  useEffect(() => {
    setState({ aiEnabled: null, byDomain: {} });
    load();
  }, [load]);

  // New leads showed up in the table -> their pending rows now exist.
  useEffect(() => {
    if (!jobId || !enabled) return undefined;
    const t = setTimeout(load, 1500);
    return () => clearTimeout(t);
  }, [resultsCount, jobId, enabled, load]);

  // Live socket events.
  useEffect(() => {
    if (!jobId || !enabled) return undefined;
    const socket = getSocket();
    const onEvent = (payload) => {
      if (!payload || payload.jobId !== jobRef.current || !payload.websiteDomain) return;
      setState((prev) => ({
        ...prev,
        byDomain: {
          ...prev.byDomain,
          [payload.websiteDomain]: {
            ...(prev.byDomain[payload.websiteDomain] || {}),
            leadId: payload.leadId,
            websiteDomain: payload.websiteDomain,
            status: payload.status,
            confidence: payload.confidence ?? prev.byDomain[payload.websiteDomain]?.confidence ?? null,
            ownerName: payload.ownerName ?? prev.byDomain[payload.websiteDomain]?.ownerName ?? null,
            error: payload.error || null,
          },
        },
      }));
    };
    const onEnriched = (payload) => {
      onEvent(payload);
      load(); // pulls the counts (employees / drawbacks / ideas)
    };
    socket.on('lead:enriching', onEvent);
    socket.on('lead:enriched', onEnriched);
    return () => {
      socket.off('lead:enriching', onEvent);
      socket.off('lead:enriched', onEnriched);
    };
  }, [jobId, enabled, load]);

  // Polling fallback while something is still in progress.
  const anyActive = Object.values(state.byDomain).some((i) => ACTIVE.has(i.status));
  useEffect(() => {
    if (!jobId || !enabled || !anyActive) return undefined;
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [anyActive, jobId, enabled, load]);

  return { ...state, reload: load };
}