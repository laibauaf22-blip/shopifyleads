import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { requestPasswordReset } from '../api.js';
import { pageMotionProps } from '../utils/pageTransition.js';

// Standalone "Forgot password?" page. Reuses the exact same .auth-page /
// .auth-card design tokens as AuthPage.jsx so it looks like part of the
// same flow instead of a bolted-on screen.
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  // Only populated in local/dev (see authController.forgotPassword) since
  // this project doesn't have a real email service wired up yet. Shown as
  // a convenience link so you can test the flow end-to-end locally. Once
  // you hook up real email sending (e.g. nodemailer/SendGrid) on the
  // backend, this will always come back empty in production and this
  // block simply won't render.
  const [devResetUrl, setDevResetUrl] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      const { devResetUrl: devUrl } = await requestPasswordReset(email);
      setSent(true);
      if (devUrl) setDevResetUrl(devUrl);
    } catch (err) {
      const message =
        err?.response?.data?.error || 'Something went wrong. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div className="auth-page" {...pageMotionProps}>
      <div className="auth-card">
        <Link to="/" className="auth-back-link">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Go back to Dashboard
        </Link>

        <Link to="/" className="auth-logo">
          <img src="/logo.png" alt="Scrappx logo" className="logo-mark" width="35" height="28" style={{ width: 'auto', height: 32, objectFit: 'contain' }} />
          Shopify Leads Scraper
        </Link>

        <h1 className="auth-title">Forgot your password?</h1>
        <p className="auth-subtitle">
          {sent
            ? "If an account exists for that email, we've sent a link to reset your password."
            : "Enter the email on your account and we'll send you a link to reset your password."}
        </p>

        {!sent && (
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="forgot-email">Email</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            {error && <div className="auth-error">{error}</div>}

            <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
              {loading ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        {sent && devResetUrl && (
          <div className="auth-dev-note">
            Dev mode — no email service configured yet, so here's your reset
            link for local testing:{' '}
            <a href={devResetUrl}>{devResetUrl}</a>
          </div>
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