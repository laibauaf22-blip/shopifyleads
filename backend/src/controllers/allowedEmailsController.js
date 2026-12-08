import logger from '../utils/logger.js';
import {
  listAllowed,
  addAllowed,
  removeAllowed,
  normalizeEmail,
  isValidEmail,
  isAdmin,
} from '../services/allowedEmailService.js';

// GET /api/admin/allowed-emails
export async function listAllowedEmails(req, res) {
  try {
    const rows = await listAllowed();
    return res.json({ rows });
  } catch (err) {
    logger.error('listAllowedEmails error:', err);
    return res.status(500).json({ error: 'Failed to load allowed accounts.' });
  }
}

// POST /api/admin/allowed-emails   { email }
export async function addAllowedEmail(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const result = await addAllowed(email, req.user.email);
    if (!result.created) {
      return res.status(409).json({ error: 'This email already has access.' });
    }
    return res.status(201).json({ message: `${email} can now sign up / log in.`, email });
  } catch (err) {
    logger.error('addAllowedEmail error:', err);
    return res.status(500).json({ error: 'Failed to add the email.' });
  }
}

// DELETE /api/admin/allowed-emails   { email }   (or ?email=)
export async function removeAllowedEmail(req, res) {
  try {
    const email = normalizeEmail(req.body?.email || req.query?.email);
    if (!email) return res.status(400).json({ error: 'Email is required.' });
    if (isAdmin(email)) {
      return res.status(400).json({ error: 'Admin accounts cannot be removed.' });
    }
    if (email === normalizeEmail(req.user.email)) {
      return res.status(400).json({ error: 'You cannot remove your own access.' });
    }
    const result = await removeAllowed(email);
    if (!result.removed) {
      return res.status(404).json({ error: 'That email is not in the allowed list.' });
    }
    return res.json({ message: `${email} has been removed and can no longer log in.`, email });
  } catch (err) {
    logger.error('removeAllowedEmail error:', err);
    return res.status(500).json({ error: 'Failed to remove the email.' });
  }
}

export default { listAllowedEmails, addAllowedEmail, removeAllowedEmail };