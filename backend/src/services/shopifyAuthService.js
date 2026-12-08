import axios from 'axios';
import config from '../config.js';
import logger from '../utils/logger.js';

// Simple in-memory cache — one token shared across all jobs in this process.
// Refreshed a little early (55 min) so an in-flight catalog request never
// gets caught using an already-expired token.
let cachedToken = null;
let cachedTokenExpiresAt = 0;

export async function getShopifyToken() {
  const now = Date.now();
  if (cachedToken && now < cachedTokenExpiresAt) {
    return cachedToken;
  }

  if (!config.shopifyClientId || !config.shopifyClientSecret) {
    throw new Error(
      'Shopify credentials not configured. Set SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET in the backend .env file.'
    );
  }

  const { data } = await axios.post(
    config.shopifyTokenEndpoint,
    {
      client_id: config.shopifyClientId,
      client_secret: config.shopifyClientSecret,
      grant_type: 'client_credentials',
    },
    {
      headers: { 'Content-Type': 'application/json' },
      timeout: config.requestTimeoutMs,
    }
  );

  if (!data?.access_token) {
    throw new Error('Shopify token endpoint did not return an access_token.');
  }

  cachedToken = data.access_token;
  // expires_in is in seconds; Shopify's tutorial states ~60 min. Refresh 5
  // minutes early as a safety margin.
  const expiresInMs = (data.expires_in ? data.expires_in - 300 : 3300) * 1000;
  cachedTokenExpiresAt = now + Math.max(expiresInMs, 60 * 1000);

  logger.info('Fetched new Shopify Catalog access token.');
  return cachedToken;
}

export default { getShopifyToken };