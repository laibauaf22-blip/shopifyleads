import { io } from 'socket.io-client';
import { BASE_URL } from './api';

/**
 * Thin wrapper around socket.io-client. This is purely an OPTIMIZATION on
 * top of the existing 2-second polling in App.jsx — polling is left
 * completely intact as the source of truth/fallback, so if the backend has
 * no socket layer at all (e.g. deployed on Vercel as a serverless
 * function — see backend/src/services/socketService.js for why WebSockets
 * can't run there), this simply fails to connect and the app keeps working
 * exactly as it did before, via polling alone.
 *
 * `autoConnect: false` + explicit connect()/disconnect() means we only hold
 * a live socket open while a job is actually being watched, not for the
 * lifetime of the tab.
 */
let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(BASE_URL, {
      autoConnect: false,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 8000,
    });

    // Swallow connection errors — this is expected and fine on backends
    // without a socket layer (e.g. Vercel). Polling covers us either way.
    socket.on('connect_error', () => {});
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected) s.connect();
  return s;
}

export function joinJobRoom(jobId) {
  if (!jobId) return;
  const s = connectSocket();
  s.emit('job:join', jobId);
}

export function leaveJobRoom(jobId) {
  if (!socket || !jobId) return;
  socket.emit('job:leave', jobId);
}

export function disconnectSocket() {
  if (socket && socket.connected) {
    socket.disconnect();
  }
}

export default {
  getSocket,
  connectSocket,
  joinJobRoom,
  leaveJobRoom,
  disconnectSocket,
};