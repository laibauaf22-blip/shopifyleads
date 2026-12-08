import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';
import config, { isAdminEmail } from '../config.js';
import { isAllowed } from '../services/allowedEmailService.js';
import { JWT_SECRET, signToken, verifyToken } from '../utils/jwt.js';
import emailService from '../services/emailService.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Shown when someone tries to register/log in with an email that isn't on
// the allowlist (config.allowedEmails / ALLOWED_EMAILS). Deliberately
// vague — never confirms or denies whether an account exists for that
// email, same spirit as the login error below.
const NOT_ALLOWED_MESSAGE = 'This email is not authorized to access this app.';

// Never send the password hash back to the frontend. `isAdmin` is just a
// boolean derived from config.adminEmails (backend-only list, never itself
// shipped to the client) — safe to include so Header.jsx can show/hide the
// "Admin Page" link without the frontend ever knowing who else is an admin.
function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name, isAdmin: isAdminEmail(user.email) };
}

export async function register(req, res) {
  try {
    const { email, password, name } = req.body || {};

    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: 'A valid email is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!(await isAllowed(cleanEmail))) {
      return res.status(403).json({ error: NOT_ALLOWED_MESSAGE });
    }

    const cleanName = name && typeof name === 'string' ? name.trim().slice(0, 100) : null;

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email: cleanEmail, password: passwordHash, name: cleanName },
    });

    const token = signToken(user);
    return res.status(201).json({ user: publicUser(user), token });
  } catch (err) {
    logger.error('register error:', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!(await isAllowed(cleanEmail))) {
      return res.status(403).json({ error: NOT_ALLOWED_MESSAGE });
    }

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user || !user.password) {
      // Same generic message whether the email doesn't exist or the
      // password is wrong — never confirm/deny which one it was.
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({ user: publicUser(user), token });
  } catch (err) {
    logger.error('login error:', err);
    return res.status(500).json({ error: 'Failed to log in.' });
  }
}

// Where the frontend's reset-password page lives, so the link we build
// actually points somewhere real. Set FRONTEND_URL in backend/.env once
// you deploy (e.g. https://yourapp.com) — defaults to the local Vite dev
// server so this works out of the box while developing.
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const RESET_TOKEN_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

export async function forgotPassword(req, res) {
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ error: 'A valid email is required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });

    // Always respond the same way whether or not the account exists, so a
    // caller can never use this endpoint to find out which emails are
    // registered. The token is only actually created below, when there IS
    // a matching user.
    const genericResponse = {
      message: "If an account exists for that email, we've sent a reset link.",
    };

    if (!user) {
      return res.json(genericResponse);
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken, resetTokenExpiry },
    });

    const resetUrl = `${FRONTEND_URL}/reset-password?token=${resetToken}`;

    // Always logged as a fallback (dev convenience + a paper trail if the
    // real send below fails/isn't configured). The actual email send is
    // fire-and-forget on purpose: a slow/failed Gmail SMTP call must never
    // make this endpoint hang or fail — the generic response below is
    // returned either way, so a caller still can't tell whether the email
    // send actually succeeded (same "never confirm/deny" spirit as the
    // rest of this endpoint).
    logger.info(`Password reset requested for ${cleanEmail}. Reset link: ${resetUrl}`);
    emailService.sendPasswordResetEmail(cleanEmail, resetUrl).catch((err) => {
      logger.warn(`Failed to send password reset email to ${cleanEmail}: ${err.message}`);
    });

    // devResetUrl is only ever sent back outside production, purely so the
    // frontend can show a clickable link for local testing without needing
    // a real inbox (and as a fallback while GMAIL_USER/GMAIL_APP_PASSWORD
    // aren't configured yet). In production this key is omitted entirely.
    if (config.nodeEnv !== 'production') {
      genericResponse.devResetUrl = resetUrl;
    }

    return res.json(genericResponse);
  } catch (err) {
    logger.error('forgotPassword error:', err);
    return res.status(500).json({ error: 'Failed to process password reset request.' });
  }
}

export async function resetPassword(req, res) {
  try {
    const { token, password } = req.body || {};
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ error: 'Reset token is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const user = await prisma.user.findUnique({ where: { resetToken: token } });
    if (!user || !user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: passwordHash,
        resetToken: null,
        resetTokenExpiry: null,
      },
    });

    return res.json({ message: 'Your password has been reset successfully.' });
  } catch (err) {
    logger.error('resetPassword error:', err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
}

export async function me(req, res) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Not authenticated.' });

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session.' });
    }

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) return res.status(401).json({ error: 'Invalid or expired session.' });
    // Access was removed by an admin -> end the session.
    if (!(await isAllowed(user.email))) return res.status(401).json({ error: 'Invalid or expired session.' });

    return res.json({ user: publicUser(user) });
  } catch (err) {
    logger.error('me error:', err);
    return res.status(500).json({ error: 'Failed to fetch current user.' });
  }
}

// Lets a logged-in user change their display name (the one shown in the
// header pill and used to name their tab in the Google Sheet — see
// sheetsService.js's resolveTabName). Password/email are NOT editable
// here — this endpoint only ever touches `name`.
export async function updateProfile(req, res) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Not authenticated.' });

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session.' });
    }

    const { name } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'A name is required.' });
    }
    const cleanName = name.trim().slice(0, 100);

    const user = await prisma.user.update({
      where: { id: payload.userId },
      data: { name: cleanName },
    });

    return res.json({ user: publicUser(user) });
  } catch (err) {
    logger.error('updateProfile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
}

export default { register, login, me, updateProfile, forgotPassword, resetPassword };