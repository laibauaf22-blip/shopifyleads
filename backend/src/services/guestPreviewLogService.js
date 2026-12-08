import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

// Saves every logged-out visitor's FREE PREVIEW search (industry pages) to Postgres
// so the admin can see who tried the tool and which sample leads they were shown
// (admin page /admin/guest-leads). Purely additive: nothing here is ever awaited
// for correctness, and any DB error is only logged, so it can never break a scrape.

const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);

export async function startGuestSearch(job) {
  if (!job?.guestPreview || !job.guestId) return;
  try {
    await prisma.guestPreviewSearch.upsert({
      where: { id: job.id },
      create: {
        id: job.id,
        guestId: job.guestId,
        ip: clip(job.guestIp, 80),
        userAgent: clip(job.guestUserAgent, 300),
        pageUrl: clip(job.guestPageUrl, 300),
        query: clip(job.customQuery || job.productType, 200),
        countryCode: clip(job.countryCode, 20),
        countryName: clip(job.countryName, 100),
        status: 'running',
      },
      update: {},
    });
  } catch (err) {
    logger.warn(`[job ${job.id}] Failed to save guest preview search: ${err.message}`);
  }
}

const real = (v) => (typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'not found' ? v.trim() : null);

export async function finishGuestSearch(job, finalStores = [], { status, error } = {}) {
  if (!job?.guestPreview || !job.guestId) return;
  try {
    const leads = (Array.isArray(finalStores) ? finalStores : [])
      .map((s) => ({
        storeName: real(s.storeName),
        website: real(s.websiteUrl),
        phone: real(s.phoneNumber),
        email: real(s.email),
      }))
      .filter((l) => l.phone || l.email)
      .slice(0, 50);

    const data = {
      status: status || 'completed',
      leadsFound: leads.length,
      leads,
      error: error ? String(error).slice(0, 500) : null,
      completedAt: new Date(),
    };
    await prisma.guestPreviewSearch.upsert({
      where: { id: job.id },
      create: {
        id: job.id,
        guestId: job.guestId,
        ip: clip(job.guestIp, 80),
        userAgent: clip(job.guestUserAgent, 300),
        pageUrl: clip(job.guestPageUrl, 300),
        query: clip(job.customQuery || job.productType, 200),
        countryCode: clip(job.countryCode, 20),
        countryName: clip(job.countryName, 100),
        ...data,
      },
      update: data,
    });
  } catch (err) {
    logger.warn(`[job ${job.id}] Failed to update guest preview search: ${err.message}`);
  }
}

export default { startGuestSearch, finishGuestSearch };