# Shopify Leads Scraper

Full-stack tool to find Shopify stores by niche + country and extract Store Name, Website, Phone Number, and Email — no login/signup required.

**Stack:** React (Vite) frontend · Node.js/Express backend · Puppeteer + Cheerio + Axios scraping · ExcelJS export.

---

## ⚠️ Important Disclaimer

- Scraping Google search results violates Google's Terms of Service. Google actively detects and blocks/captchas automated scraping — this happens with **any** free approach (not just this one). The backend detects captcha pages and stops gracefully, but you may need to slow down (`MIN_REQUEST_INTERVAL_MS`, fewer `maxPages`) or use residential proxies (not included — this project only uses free/open-source libraries) if you hit blocks frequently.
- Always respect target websites' `robots.txt` and terms of use. Use this tool responsibly and only for legitimate outreach/lead-gen purposes you're authorized to do.
- Puppeteer downloads a Chromium binary on `npm install` — make sure you have a working internet connection and enough disk space (~300MB).

---

## Project Structure

```
shopify-leads-scraper/
├── backend/
│   ├── src/
│   │   ├── index.js                # Express app entry
│   │   ├── config.js                # env-driven configuration
│   │   ├── routes/scrape.js         # API routes
│   │   ├── controllers/scrapeController.js
│   │   ├── services/
│   │   │   ├── googleSearch.js      # Puppeteer-based Google SERP scraper
│   │   │   ├── storeScraper.js      # Axios/Cheerio + Puppeteer fallback store scraper
│   │   │   ├── extractors.js        # Phone/email regex + libphonenumber-js validation
│   │   │   ├── dedupe.js            # Duplicate store removal
│   │   │   └── exportService.js     # ExcelJS .xlsx builder
│   │   ├── jobs/jobManager.js       # In-memory job/progress tracking
│   │   └── utils/                   # logger, retry/backoff helpers
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx                  # main flow + polling
    │   ├── api.js                   # axios API client
    │   ├── components/
    │   │   ├── SearchForm.jsx
    │   │   ├── ProgressBar.jsx
    │   │   ├── ResultsTable.jsx
    │   │   └── ExportButton.jsx
    │   └── styles.css
    ├── index.html
    ├── package.json
    └── .env.example
```

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev        # nodemon, http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev         # http://localhost:5173
```

Open `http://localhost:5173` in your browser. No signup/login needed.

## How It Works

1. **Input:** User enters a niche (e.g. `fashion`) and country code (e.g. `+1`).
2. **Query building:** Backend builds `"powered by shopify" "fashion" "+1"` and searches Google via Puppeteer, paginating through result pages (captcha-aware, stops early if blocked).
3. **Store visiting:** Each candidate URL is fetched with Axios/Cheerio (fast path). If the page looks JS-rendered/thin, it automatically falls back to a headless Puppeteer render. Pages are verified as real Shopify stores via known Shopify signatures (`cdn.shopify.com`, `Shopify.theme`, etc.) before being kept.
4. **Extraction:**
   - **Email:** Regex scan across the full raw HTML (including scripts, JSON-LD, meta tags, hidden elements) + `mailto:` links, filtered against known junk patterns (image assets, tracking domains, etc.), and prioritized toward business addresses (`info@`, `contact@`, `support@`...).
   - **Phone:** Uses `libphonenumber-js` to find and validate numbers matching the entered country calling code across the whole HTML/text, with a regex fallback for numbers libphonenumber misses.
5. **Concurrency & rate limiting:** `p-limit` caps concurrent store scrapes; `Bottleneck` enforces a minimum delay between outbound requests to avoid hammering hosts and reduce block risk. Failed requests are retried with exponential backoff.
6. **Dedup:** Stores are deduplicated by normalized domain before being returned.
7. **Frontend:** Polls `/api/scrape/progress/:jobId` every 2s, live-updates the results table, and shows a progress bar with page/store counters. Results can be exported to `.xlsx` at any time via `/api/scrape/export/:jobId`.

## API Endpoints

| Method | Endpoint                        | Description                          |
|--------|----------------------------------|---------------------------------------|
| POST   | `/api/scrape/start`             | Body: `{ niche, countryCode, maxPages }` → `{ jobId, status }` |
| GET    | `/api/scrape/progress/:jobId`   | Live progress + status                |
| GET    | `/api/scrape/results/:jobId`    | Current/final scraped leads           |
| GET    | `/api/scrape/export/:jobId`     | Downloads `.xlsx` of results          |
| POST   | `/api/scrape/cancel/:jobId`     | Cancels an in-progress job            |

## Tuning (backend `.env`)

- `MAX_GOOGLE_PAGES` – default number of Google result pages to paginate through
- `STORE_CONCURRENCY` – how many stores are scraped in parallel (p-limit)
- `MIN_REQUEST_INTERVAL_MS` – Bottleneck's minimum gap between outbound requests
- `MAX_RETRIES` – retry attempts per failed store fetch
- `PUPPETEER_HEADLESS` – set to `false` to watch the browser while debugging Google blocks

## Notes on Reliability

- Jobs live in server memory only (no DB, per the "no login" simple-tool requirement) and expire after 1 hour.
- If Google blocks the scraper mid-run, the job still completes with whatever candidate URLs were found before the block.
- Some Shopify stores hide contact info entirely — those rows will show `Not found` for phone/email rather than being dropped, so you can still see the store was found.
