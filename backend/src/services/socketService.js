import { Server } from 'socket.io';
import logger from '../utils/logger.js';
import config from '../config.js';

/**
 * Live progress/result push over WebSocket, layered on TOP of the existing
 * 2-second polling — polling is never removed, so nothing breaks wherever
 * this can't run.
 *
 * BUG-FIX CONTEXT: on Vercel the backend runs as a serverless function
 * (see vercel.json's maxDuration) which has no persistent, always-on
 * process — a WebSocket needs exactly that, so socket.io simply isn't
 * initialized there (see the `!process.env.VERCEL` guard in index.js that
 * calls initSocket()). Every function in this file is written to be a
 * safe no-op if io was never initialized, so callers (jobManager.js) never
 * need to check "are we on Vercel?" themselves — they just call
 * broadcastProgress/broadcastResult/broadcastStatus and this file quietly
 * does nothing when there's no socket server.
 */
let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (config.corsOrigins.includes(origin)) return callback(null, true);
        if (config.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
    },
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    // Clients join a room named after the jobId they care about, so
    // broadcasts only reach people watching that specific job.
    socket.on('job:join', (jobId) => {
      if (typeof jobId === 'string' && jobId) {
        socket.join(jobId);
      }
    });

    socket.on('job:leave', (jobId) => {
      if (typeof jobId === 'string' && jobId) {
        socket.leave(jobId);
      }
    });

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });

  logger.info('Socket.io initialized (live job updates enabled).');
  return io;
}

function emitToJob(jobId, event, payload) {
  if (!io) return; // no-op on Vercel / before init — polling covers this
  io.to(jobId).emit(event, payload);
}

export function broadcastProgress(jobId, job) {
  emitToJob(jobId, 'job:progress', {
    jobId,
    status: job.status,
    progress: job.progress,
  });
}

export function broadcastResult(jobId, job, store) {
  emitToJob(jobId, 'job:result', {
    jobId,
    store,
    resultsCount: job.results.length,
  });
}

export function broadcastStatus(jobId, job) {
  emitToJob(jobId, 'job:status', {
    jobId,
    status: job.status,
    error: job.error || null,
  });
}

// ---------------------------------------------------------------------------
// AI lead enrichment (Phase 5)
// ---------------------------------------------------------------------------

/** True once initSocket() has run in THIS process (web dyno only). */
export function isSocketReady() {
  return !!io;
}

/**
 * Sends a lead enrichment event ('lead:enriching' / 'lead:enriched') to the
 * browsers watching that lead's job (they already joined the jobId room via
 * 'job:join'). Returns true if this process has socket.io and sent it, false
 * if not (worker dyno / Vercel) — the caller (enrichmentQueue.js) then
 * publishes the event through Redis so the web dyno can forward it.
 */
export function broadcastLeadEvent(event, payload) {
  if (!io) return false;
  if (payload && payload.jobId) {
    io.to(payload.jobId).emit(event, payload);
  } else {
    io.emit(event, payload);
  }
  return true;
}

export default {
  initSocket,
  broadcastProgress,
  broadcastResult,
  broadcastStatus,
  isSocketReady,
  broadcastLeadEvent,
};