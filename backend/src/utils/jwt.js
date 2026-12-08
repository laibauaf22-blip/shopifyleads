import jwt from 'jsonwebtoken';
import logger from './logger.js';

// Falls back to a fixed dev-only string so local dev never hard-crashes
// just because JWT_SECRET hasn't been added to .env yet — but logs a loud
// warning so it's never mistaken for something safe to ship.
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-insecure-secret-change-me';
if (!process.env.JWT_SECRET) {
  logger.warn(
    'JWT_SECRET is not set in .env — using an insecure development fallback. Add a real random JWT_SECRET before deploying.'
  );
}
export const JWT_EXPIRES_IN = '30d';

export function signToken(user) {
  return jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Throws if the token is missing/invalid/expired — callers should wrap in
// try/catch (see middleware/auth.js and authController.me).
export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export default { JWT_SECRET, JWT_EXPIRES_IN, signToken, verifyToken };