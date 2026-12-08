import config from '../config.js';
import logger from '../utils/logger.js';
import emailService from '../services/emailService.js';

// POST /api/contact/sales — the "Contact our sales team" form shown to a
// logged-out visitor on the industry pages (activate ZIP/city search, or after
// the 3 free sample leads). Delivered by email to every address in config.salesContactEmails.
//
// Spam protection: hidden honeypot field, strict length limits, and a small
// per-IP in-memory rate limit (per process — fine for a low-volume form).

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const ipHits = new Map();

function tooManyRequests(ip) {
  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    ipHits.set(ip, list);
    return true;
  }
  list.push(now);
  ipHits.set(ip, list);
  return false;
}

// Plain-text field: strips control chars, collapses whitespace, caps length.
function clean(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const EMAIL_REGEX = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;

export async function submitSalesInquiry(req, res) {
  const body = req.body || {};

  // Honeypot: real users never see/fill this field. Pretend success to bots.
  if (typeof body.website === 'string' && body.website.trim()) {
    return res.json({ ok: true });
  }

  const name = clean(body.name, 100).replace(/\s+/g, ' ');
  const email = clean(body.email, 150);
  const phone = clean(body.phone, 40);
  const country = clean(body.country, 100);
  const leadsWanted = clean(body.leadsWanted, 200);
  const notes = clean(body.notes, 2000);
  // Short website forms (free sample / demo) ask for very few fields.
  const quick = body.reason === 'sample' || body.reason === 'demo';
  const city = clean(body.city, 100);
  const reason = quick
    ? body.reason === 'demo'
      ? 'Requested a 15-min demo'
      : `Requested 20 free sample leads (city: ${city || '-'})`
    : body.reason === 'feature'
      ? 'Wants to activate ZIP / city search'
      : body.reason === 'shopify'
        ? 'Used the 3 free Shopify leads on the Generate Leads page'
        : body.reason === 'general'
          ? 'Clicked "Contact sales team" on the website'
          : 'Saw the 3 free sample leads';
  const pageUrl = clean(body.pageUrl, 300);

  if (!quick && name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (!quick && !country) return res.status(400).json({ error: 'Please select your country.' });
  if (!quick && phone.replace(/\D/g, '').length < 7) return res.status(400).json({ error: 'Please enter a valid phone / WhatsApp number.' });
  if (body.reason === 'sample' && city.length < 2) return res.status(400).json({ error: 'Please enter your city.' });
  if (body.reason !== 'demo' && leadsWanted.length < 2) return res.status(400).json({ error: 'Please tell us which leads you need.' });

  if (tooManyRequests(req.ip || 'unknown')) {
    return res.status(429).json({ error: 'Too many requests. Please try again in a little while.' });
  }

  const subject = quick
    ? `${reason}: ${email} ${leadsWanted}`
    : `Sales inquiry: ${name} wants ${leadsWanted} leads (${country})`;
  const lines = [
    ['Name', name],
    ['Email', email],
    ['Phone / WhatsApp', phone],
    ['Country', country],
    ['Leads needed', leadsWanted],
    ['Context', reason],
    ['Page', pageUrl || '-'],
  ];
  const text = `${lines.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nWhat they want done:\n${notes || '-'}\n`;
  const html = `
    <div style="font-family: Arial, sans-serif; font-size: 15px; color: #1a1a1a; line-height: 1.55;">
      <h2 style="margin:0 0 12px;">New sales inquiry</h2>
      <table style="border-collapse:collapse;">
        ${lines
          .map(
            ([k, v]) =>
              `<tr><td style="padding:4px 14px 4px 0;color:#666;vertical-align:top;">${escapeHtml(k)}</td><td style="padding:4px 0;"><strong>${escapeHtml(v)}</strong></td></tr>`
          )
          .join('')}
      </table>
      <p style="margin:16px 0 4px;color:#666;">What they want done:</p>
      <p style="margin:0;white-space:pre-wrap;">${escapeHtml(notes || '-')}</p>
      <p style="margin-top:18px;color:#888;font-size:13px;">Reply to this email to answer ${escapeHtml(name || email)} directly.</p>
    </div>`;

  // Always keep a copy in the server log so an inquiry is never lost, even if
  // Gmail is not configured / temporarily failing.
  logger.info(`Sales inquiry received: ${JSON.stringify({ name, email, phone, country, leadsWanted, reason, pageUrl, notes })}`);

  const sent = await emailService.sendEmail({
    to: config.salesContactEmails,
    subject,
    text,
    html,
    replyTo: email,
  });

  if (!sent) {
    return res.status(502).json({
      error: `We couldn't send your message right now. Please email us directly at ${config.salesContactEmail}.`,
    });
  }
  return res.json({ ok: true });
}

export default { submitSalesInquiry };