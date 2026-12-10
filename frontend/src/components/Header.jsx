import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { scrollToSection } from '../utils/scrollToSection.js';
import { useAuthUser, clearAuthSession, updateStoredUser } from '../utils/auth.js';
import { updateProfile } from '../api.js';
import ConfirmModal from './ConfirmModal.jsx';
import './headerGlass.css';

// Small inline icon set for the account dropdown items — kept local to
// this file since they're single-purpose and never reused elsewhere.
const MenuIcon = {
  generate: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V10M18 20V4M6 20v-4" /></svg>
  ),
  query: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
  ),
  report: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4" /><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2Z" /><path d="M9 13h6M9 17h6" /></svg>
  ),
  history: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /><path d="M12 7v5l3 3" /></svg>
  ),
  edit: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
  ),
  logout: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></svg>
  ),
  team: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
  ),
  admin: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 4v5c0 4.5-3.4 7.9-8 9-4.6-1.1-8-4.5-8-9V7Z" /><path d="M9.5 12l2 2 3.5-3.5" /></svg>
  ),
};

// Center navigation links (Confluence-style navbar). `section` links scroll to
// a section on the landing page; `to` links open a normal route.
const NAV_LINKS = [
  { label: 'Industries', section: 'industries' },
  { label: 'How it works', section: 'how-it-works' },
  { label: 'Compare', to: '/compare' },
  { label: 'Blog', to: '/blog' },
  { label: 'FAQs', section: 'faq' },
];

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthUser();
  const isLoggedIn = !!user;
  // Optional name field means there isn't always a real name to show —
  // fall back to the part of the email before "@" so the button/nav never
  // shows a blank.
  const displayName = user ? (user.name?.trim() || user.email?.split('@')[0] || 'Account') : '';

  // --- Account dropdown (the name pill on the right, logged-in only) ---
  const accountRef = useRef(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameSaving, setNameSaving] = useState(false);
  const [nameError, setNameError] = useState(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 920) setMenuOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Closes the account dropdown on an outside click, same pattern as
  // ExportButton's own menu.
  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleClickOutside = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
        setEditingName(false);
        setNameError(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [accountMenuOpen]);

  const closeMenu = () => setMenuOpen(false);

  // Logged-in-only: opens/closes the account dropdown. Guests never call
  // this anymore — Login/Signup below have their own independent
  // handlers, so there's no shared state between "is someone logged in"
  // and "what does clicking this button do".
  const toggleAccountMenu = () => {
    setAccountMenuOpen((open) => !open);
    setEditingName(false);
    setNameError(null);
  };

  // Guest-only: Login and Signup are two plain, independent navigations.
  // Each closes the mobile menu (if open) and pushes a route directly —
  // no shared click-handler, no dependency on any auth/menu state, so a
  // stale isLoggedIn value from the instant after a logout can never make
  // these do nothing.
  const goToLogin = () => {
    closeMenu();
    navigate('/login');
  };

  const goToSignup = () => {
    closeMenu();
    // AuthPage reads this and opens straight on the signup form.
    navigate('/login', { state: { mode: 'signup' } });
  };

  const startEditName = () => {
    setNameInput(user?.name?.trim() || '');
    setNameError(null);
    setEditingName(true);
    setAccountMenuOpen(true);
  };

  const cancelEditName = () => {
    setEditingName(false);
    setNameError(null);
  };

  const saveName = async (e) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError("Name can't be empty.");
      return;
    }
    setNameSaving(true);
    setNameError(null);
    try {
      const { user: updated } = await updateProfile({ name: trimmed });
      updateStoredUser({ name: updated.name });
      setEditingName(false);
      setAccountMenuOpen(false);
    } catch (err) {
      setNameError(err?.response?.data?.error || err.message || 'Could not update your name.');
    } finally {
      setNameSaving(false);
    }
  };

  const requestLogout = () => {
    setAccountMenuOpen(false);
    setEditingName(false);
    closeMenu();
    setShowLogoutConfirm(true);
  };

  const confirmLogout = () => {
    clearAuthSession();
    setShowLogoutConfirm(false);
    navigate('/');
  };

  // Step 2 — Home / FAQs / Contact all point at a section id on
  // LandingPage. If we're already on "/", just smooth-scroll there
  // directly. If we're on any other route (currently only "/generate"),
  // navigate to "/#<id>" first — LandingPage's own mount effect (see
  // pages/LandingPage.jsx) picks up the hash once the page has actually
  // mounted and scrolls then.
  const handleSectionNav = useCallback(
    (id) => (e) => {
      e.preventDefault();
      closeMenu();
      if (location.pathname === '/') {
        scrollToSection(id);
      } else {
        navigate(`/#${id}`);
      }
    },
    [location.pathname, navigate]
  );

  const nameEditForm = (idSuffix = '') => (
    <form className="nav-account-edit-name" onSubmit={saveName}>
      <label htmlFor={`nav-name-input${idSuffix}`} className="nav-account-edit-label">
        Your name
      </label>
      <input
        id={`nav-name-input${idSuffix}`}
        type="text"
        className="nav-account-edit-input"
        value={nameInput}
        onChange={(e) => setNameInput(e.target.value)}
        maxLength={100}
        autoFocus
      />
      {nameError && <div className="nav-account-edit-error">{nameError}</div>}
      <div className="nav-account-edit-actions">
        <button
          type="button"
          className="btn btn-secondary btn-compact"
          onClick={cancelEditName}
          disabled={nameSaving}
        >
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-compact" disabled={nameSaving}>
          {nameSaving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );

   return (
    <header className="site-header">
      {/* eslint-disable-next-line react/no-danger */}
      <div style={{ display: 'none' }} dangerouslySetInnerHTML={{ __html: '<!-- Built by Lakhan -->' }} />
      <nav className="nav">
        <a href="/#top" className="logo" onClick={handleSectionNav('top')}>
          <img src="/logo.png" alt="Scrappx logo" className="logo-mark" width="38" height="30" style={{ width: 'auto', height: 34, objectFit: 'contain' }} />
          Scrappx
        </a>

        {/* Center links (visible on desktop; on mobile they live inside the
            hamburger menu below). */}
        <ul className="nav-center">
          {NAV_LINKS.map((link) => (
            <li key={link.label}>
              {link.to ? (
                <NavLink
                  to={link.to}
                  className={({ isActive }) => `nav-center-link${isActive ? ' is-active' : ''}`}
                  onClick={closeMenu}
                >
                  {link.label}
                </NavLink>
              ) : (
                <a href={`/#${link.section}`} className="nav-center-link" onClick={handleSectionNav(link.section)}>
                  {link.label}
                </a>
              )}
            </li>
          ))}
        </ul>

        <div className="nav-account" ref={accountRef}>
          {isLoggedIn ? (
            <>
              <button
                type="button"
                className="nav-account-toggle nav-account-btn"
                onClick={toggleAccountMenu}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
              >
                <span className="nav-account-name">{displayName}</span>
                <svg
                  className="nav-account-chevron"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {accountMenuOpen && (
                <div className="nav-account-menu" role="menu">
                  {!editingName ? (
                    <>
                      <div className="nav-account-menu-header">
                        <span className="nav-account-avatar">{displayName.charAt(0).toUpperCase()}</span>
                        <span className="nav-account-menu-header-text">
                          <span className="nav-account-menu-header-name">{displayName}</span>
                          {user?.email && (
                            <span className="nav-account-menu-header-email">{user.email}</span>
                          )}
                        </span>
                      </div>

                      <div className="nav-account-menu-group">
                        <NavLink
                          to="/generate"
                          className={({ isActive }) => `nav-account-menu-item nav-account-menu-link${isActive ? ' is-active' : ''}`}
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          <span className="nav-account-menu-icon"><MenuIcon.generate /></span>
                          Shopify leads
                        </NavLink>
                        <NavLink
                          to="/custom-query"
                          className={({ isActive }) => `nav-account-menu-item nav-account-menu-link${isActive ? ' is-active' : ''}`}
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          <span className="nav-account-menu-icon"><MenuIcon.query /></span>
                          Custom Query
                        </NavLink>
                        <NavLink
                          to="/progress-report"
                          className={({ isActive }) => `nav-account-menu-item nav-account-menu-link${isActive ? ' is-active' : ''}`}
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          <span className="nav-account-menu-icon"><MenuIcon.report /></span>
                          Progress Report
                        </NavLink>
                        <NavLink
                          to="/search-history"
                          className={({ isActive }) => `nav-account-menu-item nav-account-menu-link${isActive ? ' is-active' : ''}`}
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          <span className="nav-account-menu-icon"><MenuIcon.history /></span>
                          Search History
                        </NavLink>
                        {user?.isAdmin && (
                          <NavLink
                            to="/admin"
                            className={({ isActive }) => `nav-account-menu-item nav-account-menu-link${isActive ? ' is-active' : ''}`}
                            onClick={() => setAccountMenuOpen(false)}
                          >
                            <span className="nav-account-menu-icon"><MenuIcon.admin /></span>
                            Admin Page
                          </NavLink>
                        )}
                      </div>

                      <div className="nav-account-menu-divider" role="separator" />

                      <div className="nav-account-menu-group">
                        <button type="button" className="nav-account-menu-item" onClick={startEditName}>
                          <span className="nav-account-menu-icon"><MenuIcon.edit /></span>
                          Edit name
                        </button>
                        <button
                          type="button"
                          className="nav-account-menu-item nav-account-menu-item-danger"
                          onClick={requestLogout}
                        >
                          <span className="nav-account-menu-icon"><MenuIcon.logout /></span>
                          Log out
                        </button>
                      </div>
                    </>
                  ) : (
                    nameEditForm()
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="nav-auth-buttons">
              <button type="button" className="nav-login-link" onClick={goToLogin}>
                Log in
              </button>
              <button type="button" className="nav-getfree-btn" onClick={goToSignup}>
                Get it free
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className={`nav-toggle${menuOpen ? ' is-open' : ''}`}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </nav>

      <div className={`nav-mobile${menuOpen ? ' is-open' : ''}`}>
        <ul className="nav-mobile-links nav-mobile-main-links">
          {NAV_LINKS.map((link) => (
            <li key={link.label}>
              {link.to ? (
                <NavLink to={link.to} onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                  {link.label}
                </NavLink>
              ) : (
                <a href={`/#${link.section}`} onClick={handleSectionNav(link.section)}>
                  {link.label}
                </a>
              )}
            </li>
          ))}
        </ul>
        {isLoggedIn ? (
          <>
            <ul className="nav-mobile-links">
              <li>
                <NavLink to="/generate" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                  Shopify leads
                </NavLink>
              </li>
              <li>
                <NavLink to="/custom-query" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                  Custom Query
                </NavLink>
              </li>
              <li>
                <NavLink to="/progress-report" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                  Progress Report
                </NavLink>
              </li>
              <li>
                <NavLink to="/search-history" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                  Search History
                </NavLink>
              </li>
              {user?.isAdmin && (
                <li>
                  <NavLink to="/admin" onClick={closeMenu} className={({ isActive }) => (isActive ? 'active' : undefined)}>
                    Admin Page
                  </NavLink>
                </li>
              )}
              {!editingName && (
                <>
                  <li>
                    <button type="button" className="nav-logout-link" onClick={startEditName}>
                      Edit name
                    </button>
                  </li>
                  <li>
                    <button type="button" className="nav-logout-link" onClick={requestLogout}>
                      Log out
                    </button>
                  </li>
                </>
              )}
            </ul>

            {editingName && (
              <div className="nav-account-edit-name-mobile">{nameEditForm('-mobile')}</div>
            )}
          </>
        ) : (
          <div className="nav-mobile-auth-buttons">
            <button type="button" className="nav-login-link nav-login-link-mobile" onClick={goToLogin}>
              Log in
            </button>
            <button type="button" className="nav-getfree-btn nav-getfree-btn-mobile" onClick={goToSignup}>
              Get it free
            </button>
          </div>
        )}
      </div>

      <ConfirmModal
        open={showLogoutConfirm}
        title="Log out?"
        message="Are you sure you want to log out?"
        confirmLabel="Yes, log out"
        cancelLabel="No, stay logged in"
        onConfirm={confirmLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </header>
  );
}