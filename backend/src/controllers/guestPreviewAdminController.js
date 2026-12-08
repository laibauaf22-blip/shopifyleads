import prisma from '../prismaClient.js';
import logger from '../utils/logger.js';

// GET /api/admin/guest-previews — every free-preview search by a LOGGED-OUT visitor
// (industry pages), newest first. Query: range=day|week|month|year|all, q=<text>,
// page, limit. Rows include the sample leads that visitor was shown.

function rangeStart(range) {
  const now = new Date();
  if (range === 'day') return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (range === 'week') return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (range === 'month') return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  if (range === 'year') return new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  return null;
}

export async function listGuestPreviews(req, res) {
  try {
    const range = ['day', 'week', 'month', 'year', 'all'].includes(req.query.range) ? req.query.range : 'all';
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const start = rangeStart(range);

    const where = {
      ...(start ? { createdAt: { gte: start } } : {}),
      ...(q
        ? {
            OR: [
              { query: { contains: q, mode: 'insensitive' } },
              { countryName: { contains: q, mode: 'insensitive' } },
              { ip: { contains: q } },
              { guestId: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, rows, agg, visitors] = await Promise.all([
      prisma.guestPreviewSearch.count({ where }),
      prisma.guestPreviewSearch.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.guestPreviewSearch.aggregate({ where, _sum: { leadsFound: true }, _count: { _all: true } }),
      prisma.guestPreviewSearch.groupBy({ by: ['guestId'], where }),
    ]);

    const withLeads = await prisma.guestPreviewSearch.count({ where: { ...where, leadsFound: { gt: 0 } } });

    res.json({
      range,
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
      summary: {
        searches: agg._count._all,
        visitors: visitors.length,
        leadsShown: agg._sum.leadsFound || 0,
        searchesWithLeads: withLeads,
      },
      searches: rows.map((r) => ({
        id: r.id,
        // Shortened so the table stays readable; the full id is only used for searching.
        visitorId: r.guestId.slice(0, 8),
        ip: r.ip,
        userAgent: r.userAgent,
        pageUrl: r.pageUrl,
        query: r.query,
        countryName: r.countryName,
        status: r.status,
        leadsFound: r.leadsFound,
        leads: Array.isArray(r.leads) ? r.leads : [],
        error: r.error,
        createdAt: r.createdAt,
        completedAt: r.completedAt,
      })),
    });
  } catch (err) {
    logger.error('listGuestPreviews error:', err);
    res.status(500).json({ error: 'Failed to load guest preview searches.' });
  }
}

export default { listGuestPreviews };