import nodemailer from 'nodemailer';
import config from '../config.js';
import logger from '../utils/logger.js';

/**
 * Sends real emails via Gmail SMTP (nodemailer) — password resets today,
 * and a home for any future transactional/admin email (e.g. the DB size
 * monitor's warning/export alerts in a later phase).
 *
 * SETUP (one-time, in your Google Account, not in this code):
 *   1. Turn on 2-Step Verification on the Gmail account you want to send
 *      from (Google Account -> Security -> 2-Step Verification).
 *   2. Generate an App Password (Google Account -> Security -> App
 *      Passwords -> pick "Mail" -> generate). Gmail rejects SMTP login
 *      with your normal account password for third-party apps like this
 *      one, so the App Password is required, not optional.
 *   3. Put the Gmail address in GMAIL_USER and the 16-character App
 *      Password (no spaces) in GMAIL_APP_PASSWORD in backend/.env (and in
 *      Heroku config vars for production).
 *
 * Completely OFF by default: if either env var is missing, isEnabled()
 * returns false and every exported function below becomes a safe no-op —
 * exactly the same "inert until configured" pattern sheetsService.js
 * already uses for Google Sheets, so nothing breaks for anyone who hasn't
 * set this up yet.
 */

export function isEnabled() {
  return Boolean(config.gmailUser && config.gmailAppPassword);
}

// The transporter is created lazily (only on first real send, not at
// import time) and cached — creating it doesn't itself verify the
// credentials or open a connection, nodemailer does that per-send, but
// there's no reason to build it more than once per process.
let cachedTransporter = null;

function getTransporter() {
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: config.gmailUser,
        pass: config.gmailAppPassword,
      },
    });
  }
  return cachedTransporter;
}

/**
 * Generic send — the building block every other function in this file
 * (and any future one) goes through. Returns the nodemailer result on
 * success, or null on failure/when disabled. NEVER throws — every caller
 * (auth flow, future DB monitor alerts) must be able to fire-and-forget
 * this without a broken mailbox ever breaking the actual feature it's
 * attached to.
 */
export async function sendEmail({ to, subject, html, text, replyTo }) {
  if (!isEnabled()) {
    logger.debug(`emailService.sendEmail() skipped (GMAIL_USER/GMAIL_APP_PASSWORD not configured): "${subject}" to ${to}`);
    return null;
  }
  if (!to || !subject || (!html && !text)) {
    logger.warn(`emailService.sendEmail() called with missing to/subject/body — skipping.`);
    return null;
  }

  try {
    const info = await getTransporter().sendMail({
      from: `"${config.emailFromName}" <${config.gmailUser}>`,
      to,
      subject,
      replyTo: replyTo || undefined,
      text: text || undefined,
      html: html || undefined,
    });
    logger.info(`Email sent: "${subject}" to ${to} (messageId: ${info.messageId}).`);
    return info;
  } catch (err) {
    // A Gmail hiccup (bad App Password, rate limit, network blip) is only
    // ever logged. Whatever feature called this (password reset, an admin
    // alert) has its own fallback — see authController.js's forgotPassword,
    // which always logs the reset link to the console too.
    logger.warn(`Failed to send email ("${subject}" to ${to}): ${err.message}`);
    return null;
  }
}

/**
 * Password-reset email. Called from authController.js's forgotPassword().
 * Kept deliberately simple/plain-text-first — this is a transactional
 * security email, not a marketing one.
 */
export async function sendPasswordResetEmail(toEmail, resetUrl) {
  const subject = 'Reset your password';
  const text =
    `We received a request to reset your password.\n\n` +
    `Reset it here (this link expires in 1 hour):\n${resetUrl}\n\n` +
    `If you didn't request this, you can safely ignore this email — your password won't be changed.`;
  const html = `
    <div style="font-family: Arial, sans-serif; font-size: 15px; color: #1a1a1a; line-height: 1.5;">
      <p>We received a request to reset your password.</p>
      <p>
        <a href="${resetUrl}" style="display:inline-block;padding:10px 20px;background:#4f46e5;color:#ffffff;border-radius:6px;text-decoration:none;">
          Reset password
        </a>
      </p>
      <p>Or copy and paste this link into your browser (expires in 1 hour):<br>
        <a href="${resetUrl}">${resetUrl}</a>
      </p>
      <p style="color:#666;">If you didn't request this, you can safely ignore this email — your password won't be changed.</p>
    </div>
  `;
  return sendEmail({ to: toEmail, subject, text, html });
}

/**
 * Generic admin alert — a home for future system emails (e.g. the DB size
 * monitor's "90% full" warning / "auto-exported and cleared" notice) to
 * reuse without duplicating the Gmail transporter setup. Sends to
 * config.adminAlertEmail unless a different recipient is passed in.
 */
export async function sendAdminAlert({ subject, text, html, to, attachments }) {
  const recipient = to || config.adminAlertEmail;
  if (!recipient) {
    logger.warn(`emailService.sendAdminAlert() skipped — no ADMIN_ALERT_EMAIL/GMAIL_USER configured to send "${subject}" to.`);
    return null;
  }
  if (!isEnabled()) {
    logger.debug(`emailService.sendAdminAlert() skipped (Gmail not configured): "${subject}"`);
    return null;
  }
  try {
    const info = await getTransporter().sendMail({
      from: `"${config.emailFromName}" <${config.gmailUser}>`,
      to: recipient,
      subject,
      text: text || undefined,
      html: html || undefined,
      attachments: attachments || undefined,
    });
    logger.info(`Admin alert email sent: "${subject}" to ${recipient} (messageId: ${info.messageId}).`);
    return info;
  } catch (err) {
    logger.warn(`Failed to send admin alert email ("${subject}" to ${recipient}): ${err.message}`);
    return null;
  }
}

export default { isEnabled, sendEmail, sendPasswordResetEmail, sendAdminAlert };