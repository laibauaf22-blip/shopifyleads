import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { registerUser, loginUser } from '../api.js';
import { setAuthSession } from '../utils/auth.js';
import { pageMotionProps } from '../utils/pageTransition.js';

// Split-screen login/signup page — a brand-gradient left panel (logo,
// headline, decorative blobs + a leads/scan illustration) next to a white
// form panel on the right. Built from the same design tokens as the rest
// of the site (--teal/--brand-dark gradient, --violet-light, .field input
// style, .btn.btn-primary button) so it reads as part of the app instead
// of a bolted-on generic auth screen.

// Rough, dependency-free password strength heuristic — good enough for a
// visual nudge (not a security control). Scores 0-4 based on length and
// character variety, then maps to a label + color + emoji face so the
// feedback reads instantly (sad/red = weak, happy/green = strong).
function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', percent: 0, emoji: '' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  const levels = [
    { label: 'Too short', color: 'var(--danger)', emoji: '😖' },
    { label: 'Weak', color: 'var(--danger)', emoji: '😟' },
    { label: 'Fair', color: '#e0a62c', emoji: '😐' },
    { label: 'Good', color: 'var(--teal)', emoji: '🙂' },
    { label: 'Strong', color: '#17b890', emoji: '😄' },
    { label: 'Strong', color: '#17b890', emoji: '😄' },
  ];
  const level = levels[Math.min(score, levels.length - 1)];
  return {
    score,
    label: level.label,
    color: level.color,
    emoji: level.emoji,
    percent: Math.min((score / 4) * 100, 100),
  };
}

export default function AuthPage() {
  const location = useLocation();
  // The navbar's "Sign Up" button navigates here with
  // state: { mode: 'signup' } so it lands straight on the signup form
  // instead of always defaulting to login.
  const [mode, setMode] = useState(location.state?.mode === 'signup' ? 'signup' : 'login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // Shown on the login form right after a successful signup, so the user
  // knows why they landed back on "Login" instead of being dropped
  // straight into the app (see handleSubmit's isSignup branch below).
  const [signupSuccess, setSignupSuccess] = useState(false);
  const navigate = useNavigate();

  const isSignup = mode === 'signup';
  const strength = getPasswordStrength(password);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please fill in both email and password.');
      return;
    }
    if (isSignup && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      if (isSignup) {
        // Signup no longer auto-logs the user in. We only create the
        // account here, then drop them onto the Login form (same page,
        // just switch mode) so they log in explicitly on their own next
        // action — /generate is only ever reached via a real login below.
        await registerUser({ email, password, name });
        setMode('login');
        setPassword('');
        setSignupSuccess(true);
      } else {
        const { user, token } = await loginUser({ email, password });

        // Shared helper: writes the session AND notifies Header (and any
        // other component watching useAuthUser()) instantly, without
        // needing a full page reload to pick up the change. "Remember me"
        // decides whether the session survives closing the browser
        // (localStorage) or only lasts this tab session (sessionStorage).
        setAuthSession(user, token, rememberMe);

        navigate('/generate');
      }
    } catch (err) {
      const message =
        err?.response?.data?.error || 'Something went wrong. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div className="auth-split-page" {...pageMotionProps}>
      <div className="auth-split-shell">
        {/* ---------- Left brand panel ---------- */}
        <div className="auth-split-left">
          <div className="auth-split-decor" aria-hidden="true">
            <span className="auth-split-blob auth-split-blob-1" />
            <span className="auth-split-blob auth-split-blob-2" />
            <svg className="auth-split-waves" viewBox="0 0 520 620" fill="none">
              <path
                d="M-20 120C60 90 140 150 220 120C300 90 380 150 460 120C500 105 520 100 540 95"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="2"
              />
              <path
                d="M-20 220C60 190 140 250 220 220C300 190 380 250 460 220C500 205 520 200 540 195"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="2"
              />
              <path
                d="M-20 500C60 470 140 530 220 500C300 470 380 530 460 500C500 485 520 480 540 475"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="2"
              />
            </svg>
          </div>

          <Link to="/" className="auth-split-logo">
            <img src="/logo.png" alt="Scrappx logo" className="logo-mark" width="40" height="32" style={{ width: 'auto', height: 36, objectFit: 'contain', background: '#fff', borderRadius: 10, padding: 4 }} />
            Shopify Leads Scraper
          </Link>

          <div className="auth-split-copy">
            <h2>Find Shopify leads the smart way</h2>
            <p>Search any niche, any country, and pull verified store contacts in minutes.</p>
          </div>

          {/* Simple on-brand illustration: a scan/radar sweeping a stack of
              store/lead cards, echoing the reference's "folder + magnifier"
              motif but built from this site's own shapes/colors. */}
          <svg className="auth-split-illustration" viewBox="0 0 300 220" fill="none">
            <ellipse cx="150" cy="196" rx="90" ry="12" fill="#000" opacity="0.12" />
            <rect x="55" y="70" width="120" height="86" rx="14" fill="#fff" opacity="0.95" />
            <rect x="72" y="88" width="70" height="9" rx="4.5" fill="var(--violet-light)" />
            <rect x="72" y="104" width="86" height="7" rx="3.5" fill="var(--line)" />
            <rect x="72" y="118" width="60" height="7" rx="3.5" fill="var(--line)" />
            <circle cx="150" cy="140" r="9" fill="#17b890" />
            <rect x="85" y="42" width="120" height="86" rx="14" fill="#fff" />
            <rect x="102" y="60" width="80" height="9" rx="4.5" fill="var(--sky-light)" />
            <rect x="102" y="76" width="60" height="7" rx="3.5" fill="var(--line)" />
            <rect x="102" y="90" width="70" height="7" rx="3.5" fill="var(--line)" />
            <circle cx="180" cy="112" r="9" fill="var(--coral)" />
            <g transform="translate(178 96)">
              <circle cx="34" cy="34" r="30" stroke="#fff" strokeWidth="7" fill="rgba(255,255,255,0.12)" />
              <line x1="56" y1="56" x2="78" y2="78" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
            </g>
          </svg>
        </div>

        {/* ---------- Right form panel ---------- */}
        <div className="auth-split-right">
          <Link to="/" className="auth-back-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            Go back to Dashboard
          </Link>

          <h1 className="auth-title">
            {isSignup ? 'Create your account' : 'Login'}
          </h1>
          <p className="auth-subtitle">
            {isSignup
              ? 'Sign up to save your searches and track your lead history.'
              : 'Log in to see your saved searches and lead history.'}
          </p>

          {!isSignup && signupSuccess && (
            <div className="auth-success">
              Account created! Please log in below.
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignup && (
              <div className="field">
                <label htmlFor="auth-name">Name (optional)</label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <div className="password-input-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M3 3l18 18M10.6 10.7a2.5 2.5 0 003.5 3.5M7.4 7.5C4.9 9 3.3 11 2.5 12c1.6 2.7 5 6.5 9.5 6.5 1.6 0 3-.4 4.3-1.1M16.7 16.8C19 15.1 20.6 13 21.5 12c-1.5-2.6-4.8-6.4-9.5-6.5-.7 0-1.4.1-2 .3"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  )}
                </button>
              </div>

              {isSignup && password && (
                <div className="password-strength">
                  <div className="password-strength-track">
                    <div
                      className="password-strength-fill"
                      style={{ width: `${strength.percent}%`, background: strength.color }}
                    />
                  </div>
                  <span className="password-strength-label" style={{ color: strength.color }}>
                    <span className="password-strength-emoji" aria-hidden="true">
                      {strength.emoji}
                    </span>
                    {strength.label}
                  </span>
                </div>
              )}
            </div>

            {!isSignup && (
              <div className="auth-options-row">
                <label className="auth-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  Remember me
                </label>
                <Link to="/forgot-password" className="auth-forgot-link">
                  Forgot password?
                </Link>
              </div>
            )}

            {error && <div className="auth-error">{error}</div>}

            <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
              {loading ? 'Please wait…' : isSignup ? 'Create account' : 'Login'}
            </button>
          </form>

          <p className="auth-switch">
            {isSignup ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => {
                    setSignupSuccess(false);
                    setMode('login');
                  }}
                >
                  Log in
                </button>
              </>
            ) : (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => {
                    setSignupSuccess(false);
                    setMode('signup');
                  }}
                >
                  Create Account
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </motion.div>
  );
}