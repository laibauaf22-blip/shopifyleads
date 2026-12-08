import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { resetPassword } from '../api.js';
import { pageMotionProps } from '../utils/pageTransition.js';

// Same password-strength heuristic as AuthPage.jsx (kept as a small local
// copy rather than a shared import, so this page has no dependency on
// AuthPage's internals). Scores 0-4 based on length and character variety,
// then maps to a label + color + emoji face.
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

// Standalone "Reset password" page, landed on from the link sent by
// ForgotPasswordPage.jsx (URL shape: /reset-password?token=...). Reuses the
// same .auth-page / .auth-card design tokens as the rest of the auth flow.
export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  const strength = getPasswordStrength(password);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('This reset link is invalid. Please request a new one.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, password });
      setDone(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        'This reset link is invalid or has expired. Please request a new one.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div className="auth-page" {...pageMotionProps}>
      <div className="auth-card">
        <Link to="/" className="auth-logo">
          <img src="/logo.png" alt="Scrappx logo" className="logo-mark" width="35" height="28" style={{ width: 'auto', height: 32, objectFit: 'contain' }} />
          Shopify Leads Scraper
        </Link>

        <h1 className="auth-title">Reset your password</h1>
        <p className="auth-subtitle">
          {done
            ? 'Your password has been reset. Redirecting you to log in…'
            : 'Choose a new password for your account.'}
        </p>

        {!done && (
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="reset-password">New password</label>
              <input
                id="reset-password"
                type="password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              {password && (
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

            <div className="field">
              <label htmlFor="reset-confirm-password">Confirm new password</label>
              <input
                id="reset-confirm-password"
                type="password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>

            {error && <div className="auth-error">{error}</div>}

            <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
              {loading ? 'Resetting…' : 'Reset password'}
            </button>
          </form>
        )}

        <p className="auth-switch">
          Remembered your password?{' '}
          <Link to="/login" className="auth-link">
            Log in
          </Link>
        </p>
      </div>
    </motion.div>
  );
}