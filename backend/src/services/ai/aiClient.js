// AI CLIENT (Phase 0)
//
// One shared Gemini client for the whole backend. Later phases
// (enrichment research, verification) import getGeminiClient() from here
// instead of creating their own clients, so the API key is read in exactly
// one place (config.js) and never passed around.
//
// Safe when AI is off: if GEMINI_API_KEY is empty or ENRICHMENT_ENABLED=false,
// getGeminiClient() returns null and callers simply skip enrichment.

import { GoogleGenAI } from '@google/genai';
import config, { isAiEnrichmentEnabled } from '../../config.js';
import logger from '../../utils/logger.js';

let client = null;

/** Returns the shared Gemini client, or null when AI enrichment is off. */
export function getGeminiClient() {
  if (!isAiEnrichmentEnabled()) return null;
  if (!client) client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  return client;
}

/** Model name to use for every Gemini call (from GEMINI_MODEL). */
export function getGeminiModel() {
  return config.geminiModel;
}

/**
 * Status object that is safe to log or send to the admin UI.
 * Contains only the last 4 characters of the key, never the key itself.
 */
export function getAiStatus() {
  const key = config.geminiApiKey;
  return {
    provider: config.aiProvider,
    model: config.geminiModel,
    enabled: isAiEnrichmentEnabled(),
    hasApiKey: !!key,
    apiKeyHint: key ? `…${key.slice(-4)}` : null,
    concurrency: config.enrichmentConcurrency,
    dailyLimit: config.enrichmentDailyLimit,
  };
}

/** One startup line so you can see in the logs whether AI is on. */
export function logAiStatus() {
  const s = getAiStatus();
  if (s.enabled) {
    logger.info(`[AI] Enrichment ON — provider=${s.provider}, model=${s.model}, key=${s.apiKeyHint}`);
  } else if (config.aiProvider !== 'gemini') {
    logger.warn(`[AI] Enrichment OFF — AI_PROVIDER="${config.aiProvider}" is not supported (use "gemini").`);
  } else if (!s.hasApiKey) {
    logger.info('[AI] Enrichment OFF — GEMINI_API_KEY is not set.');
  } else {
    logger.info('[AI] Enrichment OFF — ENRICHMENT_ENABLED=false or ENRICHMENT_DAILY_LIMIT=0.');
  }
}

/**
 * Turns a raw Gemini SDK error into a short, readable reason.
 * Used by the test script now and by the enrichment queue later.
 */
export function describeAiError(err) {
  const status = err?.status ?? err?.code;
  const msg = String(err?.message || err || '');
  if (status === 400 && /api key/i.test(msg)) return 'Invalid API key (check GEMINI_API_KEY).';
  if (status === 401 || status === 403) return 'API key rejected or has no access to this model.';
  if (status === 404) return `Model "${config.geminiModel}" not found (check GEMINI_MODEL).`;
  if (status === 429) return 'Rate limit / quota exceeded — wait or raise your Gemini quota.';
  if (status >= 500) return 'Gemini server error — try again shortly.';
  if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT/i.test(msg)) return 'Network error reaching Gemini.';
  return msg.slice(0, 300) || 'Unknown AI error.';
}