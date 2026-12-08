import axios from 'axios';
import { getToken } from './auth.js';
import { BASE_URL } from '../api.js';

// Admin "Traffic" endpoints (backend/src/routes/admin.js -> /api/admin/traffic/*).
// Kept in its own file so api.js does not need to change. All calls need an
// admin session; a 401/403 is handled by AdminTrafficPage (redirects away).
const http = axios.create({ baseURL: `${BASE_URL}/api/admin/traffic`, timeout: 60000 });

http.interceptors.request.use((cfg) => {
  const token = getToken();
  if (token) {
    cfg.headers = cfg.headers || {};
    cfg.headers.Authorization = `Bearer ${token}`;
  }
  return cfg;
});

export async function getTrafficOverview(range = 'week') {
  const { data } = await http.get('/overview', { params: { range } });
  return data;
}

export async function getTrafficSessions({ range = 'week', q = '', visitor = 'all', page = 1, limit = 20 } = {}) {
  const { data } = await http.get('/sessions', {
    params: { range, q: q || undefined, visitor: visitor === 'all' ? undefined : visitor, page, limit },
  });
  return data;
}

export async function getTrafficSession(id) {
  const { data } = await http.get(`/sessions/${encodeURIComponent(id)}`);
  return data;
}