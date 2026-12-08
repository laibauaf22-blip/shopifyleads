import prisma from '../prismaClient.js';
import { verifyToken } from '../utils/jwt.js';
import { isAdminEmail } from '../config.js';
import { isAllowed } from '../services/allowedEmailService.js';

// Reads the "Authorization: Bearer <token>" header (if present), verifies
// it, and attaches `req.user = { id, email, name }` for downstream
// controllers to use. Never blocks the request on its own — a missing or
// invalid token just leaves req.user undefined and the request continues
// as a guest, exactly like before this middleware existed. This is what
// lets scrapeController.startScrape tag a job with "who ran this search"
// (name/email -> shown in the Google Sheet) whenever the person is logged
// in, without breaking the app for anyone who isn't.
export async function attachUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return next();

    const payload = verifyToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (user && (await isAllowed(user.email))) {
      req.user = { id: user.id, email: user.email, name: user.name };
    }
  } catch {
    // Invalid/expired token — just treat the request as a guest instead of
    // failing it outright.
  }
  next();
}

// Strict version of attachUser: BLOCKS the request (401) instead of letting
// it through as a guest. Used for the Progress Report analytics endpoints,
// which must never run without a real, authenticated userId to scope
// queries to (see routes/analytics.js).
export async function requireAuth(req, res, next) {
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
    if (!(await isAllowed(user.email))) return res.status(401).json({ error: 'Invalid or expired session.' });

    req.user = { id: user.id, email: user.email, name: user.name };
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Authentication check failed.' });
  }
}

// Strictest of the three: everything requireAuth does, PLUS the logged-in
// user's email must be in config.adminEmails (see config.js#isAdminEmail).
// Used only for the admin dashboard's own routes (routes/admin.js) — a
// valid session alone is never enough there, unlike every other
// authenticated route in the app. Returns 403 (not 401) for a real,
// logged-in user who simply isn't an admin, so the frontend can tell
// "you're not logged in" apart from "you're logged in but not allowed
// here" if it ever needs to.
export async function requireAdmin(req, res, next) {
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

    if (!isAdminEmail(user.email)) {
      return res.status(403).json({ error: 'Admin access only.' });
    }

    req.user = { id: user.id, email: user.email, name: user.name };
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Authentication check failed.' });
  }
}

export default { attachUser, requireAuth, requireAdmin };