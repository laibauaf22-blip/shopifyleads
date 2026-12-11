import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import config from './config.js';
import logger from './utils/logger.js';
import scrapeRoutes from './routes/scrape.js';
import authRoutes from './routes/auth.js';
import analyticsRoutes from './routes/analytics.js';
import historyRoutes from './routes/history.js';
import adminRoutes from './routes/admin.js';
import trackRoutes from './routes/track.js';
import queuedSearchRoutes from './routes/queuedSearches.js';
import contactRoutes from './routes/contact.js';
import leadsRoutes from './routes/leads.js';
import { closeBrowser } from './services/browserPool.js';
import { initSocket } from './services/socketService.js';
import { startDbMonitor } from './services/dbMonitorService.js';
import { startMemoryGuard } from './services/memoryGuard.js';
import { reconcileStaleJobs, startStaleJobReaper } from './services/jobReconciliationService.js';
import { startQueuedSearchScheduler } from './services/queuedSearchService.js';
import { logAiStatus } from './services/ai/aiClient.js';
import {
  startEnrichmentRunner,
  startEnrichmentEventBridge,
  stopEnrichmentRunner,
} from './services/enrichment/enrichmentQueue.js';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// backend/src -> ../.. -> project root -> frontend/dist (built by
// `heroku-postbuild` before this server ever starts, see root package.json)
const frontendDistPath = path.join(__dirname, '../../frontend/dist');

const app = express();

// Behind Heroku/Vercel's proxy, req.ip would otherwise be the PROXY's address
// for every visitor. The free-leads limit counts by IP, so trust the
// X-Forwarded-For header added by the platform (see config.trustProxy).
app.set('trust proxy', config.trustProxy);

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection (server kept running):', reason);
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception (server kept running):', err);
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.corsOrigins.includes(origin)) return callback(null, true);
      if (config.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        return callback(null, true);
      }
      logger.warn(`Blocked CORS request from origin: ${origin}`);
      return callback(new Error('Not allowed by CORS'));
    },
    exposedHeaders: ['Content-Disposition'],
    // Required for the guest_id cookie (middleware/guestIdentity.js) to be
    // set by the browser and sent back on later requests — without this,
    // a cross-origin request (frontend on :5173, backend on :5000) silently
    // drops Set-Cookie / Cookie headers and every request looks like a
    // brand-new guest.
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));

app.get('/ucp/agent-profile.json', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json({
    ucp: {
      version: config.shopifyUcpVersion,
      capabilities: {
        'dev.ucp.shopping.catalog.search': [{ version: config.shopifyUcpVersion }],
        'dev.shopify.catalog.global': [{ version: config.shopifyUcpVersion }],
      },
    },
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/scrape', scrapeRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/track', trackRoutes);
app.use('/api/queued-searches', queuedSearchRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/leads', leadsRoutes);

// Serve the built React app (frontend/dist) from this same server so
// frontend + backend run as ONE Heroku dyno / ONE deploy. Any request that
// isn't for /api/* or /ucp/* falls through to index.html so React Router
// can handle client-side routes like /generate, /login, etc. — including
// on a hard refresh or a directly-typed URL.
// extensions: ['html'] lets /dentist-leads serve the prerendered
// dist/dentist-leads.html (made by frontend/scripts/prerender.mjs) with no
// redirect, so the URL stays exactly as in the sitemap/canonical. Routes
// without a matching .html file (/generate, /login, ...) fall through to the
// index.html fallback below, as before.
// /blog is a directory in dist (dist/blog/<slug>.html), so serve its prerendered
// listing page explicitly; /blog/<slug> is handled by the static line below.
app.get('/blog', (req, res, next) => {
  res.sendFile(path.join(frontendDistPath, 'blog', 'index.html'), (err) => {
    if (err) next();
  });
});

// Same for /compare (dist/compare/index.html + dist/compare/<slug>.html).
app.get('/compare', (req, res, next) => {
  res.sendFile(path.join(frontendDistPath, 'compare', 'index.html'), (err) => {
    if (err) next();
  });
});

// And /answers (dist/answers/index.html + dist/answers/<slug>.html).
app.get('/answers', (req, res, next) => {
  res.sendFile(path.join(frontendDistPath, 'answers', 'index.html'), (err) => {
    if (err) next();
  });
});

app.use(
  express.static(frontendDistPath, {
    extensions: ['html'],
    redirect: false,
    // /assets/* files have a content hash in their name, so they can be cached
    // for a year. HTML must always be revalidated so a new deploy shows at once.
    setHeaders(res, filePath) {
      if (/[\\/]assets[\\/]/.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/\.html$/.test(filePath)) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (/\.(png|jpg|jpeg|svg|ico|webp)$/.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      }
    },
  })
);

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/ucp')) return next();
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
});

// Only start a normal server when running locally.
// On Vercel, this file just exports "app" and Vercel handles requests itself.
if (!process.env.VERCEL) {
  // Wrapping the Express app in a plain http.Server (instead of just
  // app.listen()) lets socket.io attach to the SAME server/port — no
  // second port to configure, no extra CORS setup beyond what socketService
  // already does. This only happens off Vercel: WebSockets need a
  // persistent, always-on connection that a serverless function can't
  // provide (see socketService.js for the full explanation), so on Vercel
  // initSocket() is never called and the frontend's 2s polling is the only
  // (and sufficient) way updates get through.
  const server = http.createServer(app);
  initSocket(server);

  server.listen(config.port, () => {
    logger.info(`Shopify Leads Scraper backend running on http://localhost:${config.port}`);
    logger.info(`Health check: http://localhost:${config.port}/api/health`);
    logAiStatus();
  });

  // Real-time RAM Monitoring Logger (Triggers every 3 seconds)
  setInterval(() => {
    const memory = process.memoryUsage();
    const rssMB = (memory.rss / 1024 / 1024).toFixed(2);
    const heapMB = (memory.heapUsed / 1024 / 1024).toFixed(2);
    
    logger.info(`[RUNTIME RAM] Total RSS: ${rssMB} MB | JS Heap: ${heapMB} MB`);
  }, 3000);

  // DB size monitor (step 8): a recurring setInterval, so — same reasoning
  // as initSocket() above — it only makes sense on a persistent, always-on
  // dyno/process, never on Vercel's serverless functions (which don't stay
  // alive between requests, so a setInterval there would never actually
  // tick on a schedule).
  startDbMonitor();

  // Keeps memory below the dyno quota on long jobs (see memoryGuard.js).
  startMemoryGuard();

  // Same stale-job cleanup worker.js runs on startup (see
  // jobReconciliationService.js) — only matters here when
  // SCRAPE_QUEUE_MODE is off and this web dyno runs scrapes itself, so a
  // job killed by THIS dyno's own restart also gets its DB status closed
  // out instead of staying "running" forever.
  reconcileStaleJobs();
  // ...and keep doing it every 5 minutes, so a job whose process died is
  // closed out quickly instead of only at the next restart.
  startStaleJobReaper();

  // Optional "Queue" feature (Leads page popup): starts a user's waiting
  // search by itself once their current one has finished + the cool-down
  // (QUEUED_SEARCH_DELAY_MINUTES, default 10) has passed. Persistent process
  // only, same reasoning as the monitors above.
  startQueuedSearchScheduler();

  // AI lead enrichment queue (Phase 5): picks up Mature leads waiting for
  // enrichment and runs them in the background. Does nothing when AI
  // enrichment is OFF. The bridge forwards 'lead:enriched' events that the
  // worker dyno publishes through Redis to the browsers connected here.
  startEnrichmentRunner({ role: 'web' });
  startEnrichmentEventBridge();

  async function shutdown(signal) {
    logger.info(`${signal} received. Shutting down gracefully...`);
    server.close(() => logger.info('HTTP server closed.'));
    stopEnrichmentRunner();
    await closeBrowser();
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

export default app;