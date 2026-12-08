import logger from './logger.js';

/**
 * Retries an async function with exponential backoff.
 * @param {Function} fn - async function to execute
 * @param {Object} options
 * @param {number} options.retries - max retry attempts
 * @param {number} options.baseDelayMs - base delay between retries
 * @param {string} options.label - label for logging
 */
export async function withRetry(fn, { retries = 3, baseDelayMs = 500, label = 'task' } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 200);
      logger.warn(`[retry] ${label} failed (attempt ${attempt}/${retries}): ${err.message}`);
      if (attempt < retries) {
        await sleep(delay);
      }
    }
  }
  throw lastError;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
