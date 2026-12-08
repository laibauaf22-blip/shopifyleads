// ---------------------------------------------------------------------------
// aiFacts.js — "answer-ready" facts about Scrappx for AI assistants
// (ChatGPT, Gemini, Perplexity, Claude, Google AI Overviews) and for people.
//
// One source of truth used by:
//   - src/components/AskAi.jsx   (visible homepage section)
//   - scripts/prerender.mjs      (static HTML, SoftwareApplication JSON-LD,
//                                 and public /llms.txt)
//
// Keep every fact TRUE and specific. AI systems quote short, clear, factual
// sentences, so each fact is a self-contained statement. No invented
// numbers, ratings, prices or customer counts.
// ---------------------------------------------------------------------------

export const AI_FACTS = [
  { q: 'What is Scrappx?', a: 'Scrappx is a web-based lead generation tool that finds local businesses by industry and location and collects each business name, website, phone number and email address into one exportable list.' },
  { q: 'Who is Scrappx for?', a: 'Marketing and web agencies, SaaS companies, freelancers and sales teams that sell to local service businesses (dentists, plumbers, real estate agents, law firms, restaurants and more) or to Shopify stores.' },
  { q: 'How does Scrappx find leads?', a: 'You choose an industry, pick a country, then enter a town or up to 50 ZIP codes. Scrappx searches the web live, merges duplicates across ZIP codes, and collects phone numbers and emails when they are publicly listed on the business website.' },
  { q: 'What data does Scrappx return?', a: 'Business name, website URL, and phone number and email address when publicly listed, scoped to the country, town or ZIP code you searched. Results export to Excel.' },
  { q: 'Which countries does Scrappx cover?', a: 'Custom industry searches cover the United States, Canada and the United Kingdom. The Shopify store search supports a wider list of countries.' },
  { q: 'How is Scrappx different from Apollo, ZoomInfo or Lusha?', a: 'Those are person-level B2B contact databases for prospecting by job title. Scrappx is location-first: it builds lists of local businesses by industry and ZIP code. Many teams use both.' },
  { q: 'Can Scrappx find Shopify stores?', a: 'Yes. The Shopify leads tool finds Shopify stores by niche and country using Google search or the Shopify catalog, with store contact details you can export.' },
  { q: 'What are the limits of Scrappx?', a: 'Scrappx does not include email sequencing or a CRM, and it returns phone numbers and emails only when they are publicly listed, so some rows have a phone but no email. It does not provide job titles or direct-dial mobile numbers.' },
  { q: 'How do I start with Scrappx?', a: 'Create a free account, open an industry page (for example dentist leads) or a custom query, choose a location, run the search and download the Excel file.' },
];

// Questions visitors can send to an AI assistant with one click.
export const AI_QUESTIONS = [
  'What is Scrappx and how does it find local business leads?',
  'Best tools to find local business leads by ZIP code?',
  'Scrappx vs Apollo.io for local business leads: which should I use?',
  'How can I build a dentist or plumber lead list with phone and email?',
];

export const AI_PLATFORMS = [
  { id: 'chatgpt', name: 'ChatGPT', url: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}` },
  { id: 'perplexity', name: 'Perplexity', url: (q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(q)}` },
  { id: 'claude', name: 'Claude', url: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}` },
  { id: 'google', name: 'Google AI Mode', url: (q) => `https://www.google.com/search?udm=50&q=${encodeURIComponent(q)}` },
  // Gemini has no official prefill URL: the component copies the question,
  // then opens Gemini so the visitor can paste it.
  { id: 'gemini', name: 'Gemini', url: () => 'https://gemini.google.com/app', copy: true },
];

export function softwareJsonLd(site) {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${site}/#software`,
    name: 'Scrappx',
    url: `${site}/`,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description:
      'Scrappx finds local business leads by industry, country, town or ZIP code and collects business names, websites, phone numbers and emails into an Excel export.',
    featureList: [
      'Search local businesses by industry and location',
      'Batch up to 50 ZIP codes per search with duplicates merged',
      'Business website, phone number and email when publicly listed',
      'One-click Excel export',
      'Shopify store lead search',
    ],
    publisher: { '@id': `${site}/#organization` },
  };
}