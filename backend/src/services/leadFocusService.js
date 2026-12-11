import validator from 'validator';
import { isRealContact } from './guestPreviewService.js';

// Custom Query "lead type" sections (frontend: LeadTypePicker.jsx).
//   'phone'  -> Leads for Calling          — a lead counts only if it has a real phone number
//   'email'  -> Leads for Email Marketing  — a lead counts only if it has a real email
//   'mature' -> Mature Leads               — a lead counts only if it has BOTH phone and email
// Every lead still carries ALL of its data (name, website, phone, email...);
// the focus only decides which leads count toward the user's requested
// number and the order they are shown/exported in.
export const LEAD_FOCUSES = ['phone', 'email', 'mature'];

export const MIN_TARGET_LEADS = 1;
export const MAX_TARGET_LEADS = 500;

// Rough number of candidate URLs needed per wanted lead, per focus. Used only
// to size how many search pages are fetched (each page ~10 URLs), so a request
// for 10 leads doesn't burn 200 pages of search credits. Scraping itself
// stops the moment the requested number of leads is reached.
const URLS_PER_LEAD = { phone: 4, email: 5, mature: 8 };
const MIN_SEARCH_PAGES = 2;

export function cleanLeadFocus(value) {
  return LEAD_FOCUSES.includes(value) ? value : null;
}

export function cleanTargetLeads(value) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n) || n < MIN_TARGET_LEADS) return null;
  return Math.min(n, MAX_TARGET_LEADS);
}

export function hasRealPhone(store) {
  return isRealContact(store?.phoneNumber) && !store?.phoneNumberIsBestGuess;
}

export function hasRealEmail(store) {
  return isRealContact(store?.email);
}

// ---------------------------------------------------------------------------
// MATURE LEAD RULE (Phase 6) — the ONE place that decides it.
// A lead is Mature only when it has BOTH a real phone number AND a real,
// well-formed email. Any real email counts (info@, support@, gmail...); a
// Gmail address is not required. Used by the Mature Leads section, by the
// auto-enrichment queue and by the Re-run button, so they can never disagree.
// ---------------------------------------------------------------------------
const MIN_PHONE_DIGITS = 7;

function phoneLooksReal(value) {
  return String(value || '').replace(/\D/g, '').length >= MIN_PHONE_DIGITS;
}

function emailLooksReal(value) {
  return validator.isEmail(String(value || '').trim());
}

// A freshly scraped store (phoneNumber / email / phoneNumberIsBestGuess).
export function isMatureLead(store) {
  return (
    hasRealPhone(store) &&
    hasRealEmail(store) &&
    phoneLooksReal(store.phoneNumber) &&
    emailLooksReal(store.email)
  );
}

// A saved database lead (phone / email columns; null = not found).
export function isMatureRecord(lead) {
  return (
    isRealContact(lead?.phone) &&
    isRealContact(lead?.email) &&
    phoneLooksReal(lead.phone) &&
    emailLooksReal(lead.email)
  );
}

// Does this lead count toward the requested number for this focus?
export function qualifiesForFocus(store, focus) {
  if (focus === 'phone') return hasRealPhone(store);
  if (focus === 'email') return hasRealEmail(store);
  if (focus === 'mature') return isMatureLead(store);
  return true;
}

// Higher = shown first. The focus field always weighs most; the other
// contact field is a tie-breaker so "phone + email" beats "phone only".
export function focusScore(store, focus) {
  const phone = hasRealPhone(store) ? 1 : 0;
  const email = hasRealEmail(store) ? 1 : 0;
  if (focus === 'phone') return phone * 2 + email;
  if (focus === 'email') return email * 2 + phone;
  return phone + email;
}

export function sortByFocus(stores, focus) {
  if (!focus) return stores;
  return stores
    .map((s, i) => ({ s, i, score: focusScore(s, focus) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.s);
}

// How many search pages to fetch for a target-sized job.
export function searchPagesForTarget(targetLeads, focus, ceiling, zipCount = 0) {
  const perLead = URLS_PER_LEAD[focus] || URLS_PER_LEAD.mature;
  let pages = Math.max(MIN_SEARCH_PAGES, Math.ceil((targetLeads * perLead) / 10));
  // ZIP batch: maxPages applies PER ZIP, so spread the budget across them.
  if (zipCount > 0) pages = Math.max(1, Math.ceil(pages / zipCount));
  return Math.min(pages, ceiling);
}

export default {
  LEAD_FOCUSES,
  MIN_TARGET_LEADS,
  MAX_TARGET_LEADS,
  cleanLeadFocus,
  cleanTargetLeads,
  hasRealPhone,
  hasRealEmail,
  isMatureLead,
  isMatureRecord,
  qualifiesForFocus,
  focusScore,
  sortByFocus,
  searchPagesForTarget,
};