// Small shared helper around the auth session (authToken / authUser — see
// AuthPage.jsx). Centralizing it here means Header.jsx (which needs to know
// "is someone logged in, and what's their name") and AuthPage.jsx (which
// writes the session on login/signup) always agree on the same keys, and
// both react instantly to a login/logout happening anywhere in the app —
// not just after a full page reload — via a custom "auth-change" event.
//
// "Remember me" support: when checked (the default), the session is written
// to localStorage and survives closing the browser. When unchecked, it's
// written to sessionStorage instead, so it disappears once the tab/browser
// closes. Every read checks localStorage first, then sessionStorage, so the
// rest of the app never needs to know which one a given session lives in.
import { useEffect, useState } from 'react';

const AUTH_CHANGE_EVENT = 'shopify-leads-auth-change';

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('authUser') || sessionStorage.getItem('authUser');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getToken() {
  return localStorage.getItem('authToken') || sessionStorage.getItem('authToken');
}

// Called right after a successful login/signup. `remember` (default true)
// picks localStorage (persists across browser restarts) vs sessionStorage
// (cleared when the tab/browser closes).
export function setAuthSession(user, token, remember = true) {
  // Clear both first so switching "remember me" on/off between logins never
  // leaves a stale copy of the session in the other storage.
  localStorage.removeItem('authToken');
  localStorage.removeItem('authUser');
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('authUser');

  const storage = remember ? localStorage : sessionStorage;
  storage.setItem('authToken', token);
  storage.setItem('authUser', JSON.stringify(user));
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

// Called after a successful "Edit name" save — patches just the stored
// user object (keeping the same token/storage it already lived in) so the
// header and everywhere else using useAuthUser() picks up the new name
// immediately, without forcing a re-login.
export function updateStoredUser(patch) {
  const inLocal = !!localStorage.getItem('authUser');
  const storage = inLocal ? localStorage : sessionStorage;
  const raw = storage.getItem('authUser');
  if (!raw) return;
  try {
    const current = JSON.parse(raw);
    storage.setItem('authUser', JSON.stringify({ ...current, ...patch }));
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  } catch {
    // Corrupt stored value — nothing sensible to patch, leave it alone.
  }
}

// Called on Logout.
export function clearAuthSession() {
  localStorage.removeItem('authToken');
  localStorage.removeItem('authUser');
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('authUser');
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

// Live-updating hook: returns the current logged-in user (or null), and
// re-renders the component the moment login/logout happens anywhere in the
// app (same tab via the custom event, other tabs via the native "storage"
// event).
export function useAuthUser() {
  const [user, setUser] = useState(() => getStoredUser());

  useEffect(() => {
    const refresh = () => setUser(getStoredUser());
    window.addEventListener(AUTH_CHANGE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return user;
}