// Validates/cleans the OPTIONAL zipCodes[] array a user can send instead of
// (or in addition to picking) the single Town/ZIP field. Kept deliberately
// permissive on FORMAT (this field is reused for plain town names too, not
// just numeric postal codes — same as the existing single `zipCode` field),
// but strict about batch size and duplicates so a bad request fails fast
// with a clear error instead of quietly running 40 searches.

import config from '../config.js';

const MAX_ZIP_LENGTH = 20;

function sanitizeOne(raw) {
  if (typeof raw !== 'string') return '';
  // Same rule as scrapeController's sanitizeSearchText: strip only the
  // characters that could break out of the quoted search-query phrase.
  return raw.trim().replace(/[<>]/g, '').slice(0, MAX_ZIP_LENGTH);
}

/**
 * @param {unknown} rawZipCodes - whatever the client sent for `zipCodes`
 * @returns {{ zipCodes: string[], error: string|null }}
 *   zipCodes is always an array (possibly empty — empty means "no batch,
 *   fall back to the existing single-search behavior"). error is set (and
 *   zipCodes is []) only when the input itself is invalid.
 */
export function validateZipCodes(rawZipCodes) {
  if (rawZipCodes === undefined || rawZipCodes === null || rawZipCodes === '') {
    return { zipCodes: [], error: null };
  }

  if (!Array.isArray(rawZipCodes)) {
    return { zipCodes: [], error: '"zipCodes" must be an array of ZIP codes (or omitted entirely).' };
  }

  const cleaned = [];
  const seen = new Set();

  for (const entry of rawZipCodes) {
    const value = sanitizeOne(entry);
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue; // silently drop duplicates, same as the plan
    seen.add(key);
    cleaned.push(value);
  }

  if (cleaned.length > config.maxZipCodes) {
    return {
      zipCodes: [],
      error: `A maximum of ${config.maxZipCodes} ZIP codes is supported per search (received ${cleaned.length}).`,
    };
  }

  return { zipCodes: cleaned, error: null };
}

export default { validateZipCodes };