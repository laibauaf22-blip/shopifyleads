// ---------------------------------------------------------------------------
// comparisons.js — single source of truth for every /compare/* page.
//
// ADD A NEW COMPARISON = add ONE object to COMPETITORS below. Nothing else:
//   - App.jsx builds the route /compare/<slug>
//   - Footer.jsx + the /compare hub list it automatically
//   - scripts/prerender.mjs writes dist/compare/<slug>.html + sitemap.xml
//
// Keep claims honest: competitor cells describe public, general positioning
// only (no invented prices or numbers). Vendors change plans often, so each
// page carries a "check the vendor's site" disclaimer.
// ---------------------------------------------------------------------------

export const COMPARE_UPDATED = '2026-12-04';

// What Scrappx offers, used as the highlighted column in every table.
export const SCRAPPX_PROFILE = {
  focus: 'Local business lead lists by industry and location',
  data: 'Searched live when you run a query, not a pre-built database',
  location: 'Country, town or up to 50 ZIP codes per search, duplicates merged',
  contact: 'Business name, website, phone and email when publicly listed',
  outreach: 'None built in: export to Excel and use your own CRM or email tool',
  pricing: 'Free account to start; contact the team for larger volumes',
  setup: 'Nothing to install: pick an industry and a location, then run',
};

export const COMPARE_ROWS = [
  { key: 'focus', label: 'Main focus' },
  { key: 'data', label: 'Where the data comes from' },
  { key: 'location', label: 'Location targeting' },
  { key: 'contact', label: 'Contact data' },
  { key: 'outreach', label: 'Built-in outreach' },
  { key: 'pricing', label: 'Pricing model' },
  { key: 'setup', label: 'Setup' },
];

export const COMPARE_META = {
  title: 'Scrappx Alternatives: Compare Lead Generation Tools',
  description:
    'Compare Scrappx with Apollo, ZoomInfo, Lusha, Hunter, Outscraper and more. See which lead generation tool fits local business leads by city or ZIP code.',
  keywords:
    'lead generation tools comparison, best lead generation tools, Apollo alternative, ZoomInfo alternative, Lusha alternative, Hunter alternative, Outscraper alternative, local business lead generation software',
  heading: 'Scrappx vs other lead generation tools',
  intro:
    'Every lead tool is built for a different job. Some are huge contact databases for enterprise sales, some are LinkedIn automation, some are general web scrapers. Scrappx is built for one thing: fast, location-based lists of local businesses with website, phone and email. Pick a tool below to see an honest side-by-side.',
};

export const COMPETITORS = [
  {
    slug: 'apollo-alternative',
    name: 'Apollo.io',
    short: 'Apollo',
    category: 'B2B contact database + sales engagement',
    tagline: 'Apollo is built around people and job titles. Scrappx is built around places and local businesses.',
    metaDesc:
      'Looking for an Apollo.io alternative for local business leads? Compare Scrappx and Apollo on ZIP code targeting, phone and email data, exports and workflow.',
    keywords: 'Apollo alternative, Apollo.io alternative, Scrappx vs Apollo, Apollo vs Scrappx, local business leads, lead generation tool',
    summary:
      'Apollo.io is a large B2B database of people and companies with built-in email sequences and a dialer. It shines when you target specific job titles at companies of any size.',
    bestFor: 'Sales teams that prospect by job title and want outreach tools in the same platform.',
    cells: {
      focus: 'B2B contact and company database with sales engagement',
      data: 'Large pre-built people-and-company database plus enrichment',
      location: 'Filters by person or company location; not organised around ZIP-code territories',
      contact: 'Work emails, phone numbers, job titles and company data',
      outreach: 'Yes: email sequences, dialer and workflows',
      pricing: 'Free tier plus paid per-user plans with credit limits',
      setup: 'Account setup, filters and sequence configuration',
    },
    scrappxWins: [
      { t: 'Territory-first lists', d: 'Build a list for one city or a batch of ZIP codes in a single search. That matches how plumbers, dentists and salons are actually sold to.' },
      { t: 'Built for small local businesses', d: 'Many local service businesses have a website and a phone number but no named decision maker in a database. Scrappx starts from the business, not the person.' },
      { t: 'Live results on demand', d: 'Each search runs when you start it, so the list reflects what is publicly online now instead of an older snapshot.' },
      { t: 'A simpler workflow', d: 'Choose an industry, choose a place, export to Excel. There are no sequences or credit tiers to configure first.' },
    ],
    theyWin: [
      { t: 'Job-title targeting', d: 'If you need a VP of Marketing or a Head of IT, a person-level database is the right tool.' },
      { t: 'Outreach built in', d: 'Apollo can send sequences and make calls from the same account. Scrappx exports a list and leaves outreach to your own tools.' },
      { t: 'Company-level filters', d: 'Headcount, funding and technology filters help when you sell to mid-size or large companies.' },
    ],
    chooseScrappx: ['You sell to local businesses in a city or ZIP code', 'You want a fresh list in minutes with no setup', 'You already have a CRM or email tool'],
    chooseThem: ['You sell to specific job titles', 'You want sequences and a dialer in one tool', 'Your buyers are mid-size or large companies'],
    faqs: [
      { q: 'Is Scrappx a good Apollo alternative for local businesses?', a: 'Yes, if your buyers are local service businesses such as dentists, plumbers or restaurants. Scrappx searches by industry and ZIP code and returns the business website, phone and email when publicly listed. Apollo is stronger when you target job titles at larger companies.' },
      { q: 'Can I use Scrappx and Apollo together?', a: 'Yes. Many teams use a location-based tool for local business lists and a contact database for account-based outreach. Export your Scrappx list to Excel and import it into any CRM or sequencing tool.' },
    ],
    related: ['zoominfo-alternative', 'lusha-alternative', 'outscraper-alternative'],
  },
  {
    slug: 'zoominfo-alternative',
    name: 'ZoomInfo',
    short: 'ZoomInfo',
    category: 'Enterprise sales intelligence platform',
    tagline: 'ZoomInfo is an enterprise intelligence suite. Scrappx is a lightweight lead list builder for local markets.',
    metaDesc:
      'Need a ZoomInfo alternative for local business leads? See how Scrappx compares on ZIP code search, contact data, setup time and exports.',
    keywords: 'ZoomInfo alternative, ZoomInfo alternatives for small business, Scrappx vs ZoomInfo, local business lead list, B2B lead generation',
    summary:
      'ZoomInfo is an enterprise go-to-market platform with a large B2B database, intent signals and sales workflows. It is typically bought by larger sales and marketing organisations.',
    bestFor: 'Enterprise teams that need deep company data, intent signals and CRM-integrated workflows.',
    cells: {
      focus: 'Enterprise B2B intelligence, intent data and sales workflows',
      data: 'Large managed B2B database with firmographics and intent signals',
      location: 'Company and contact location filters at account level',
      contact: 'Direct contacts, company data, org charts and intent signals',
      outreach: 'Sales and marketing workflow tools in the wider platform',
      pricing: 'Quote-based, usually through a sales conversation',
      setup: 'Sales-led onboarding and CRM integration',
    },
    scrappxWins: [
      { t: 'No sales process', d: 'Create an account and start searching. There is no demo call or contract to get through before you see a list.' },
      { t: 'Right-sized for local outreach', d: 'If you only need dentists in one city, a full enterprise suite is more than you need. Scrappx does that one job quickly.' },
      { t: 'ZIP-code territories', d: 'Run up to 50 ZIP codes in one job and get one merged, de-duplicated list for the territory.' },
      { t: 'Plain Excel export', d: 'Download the list and open it anywhere. No required integration with a specific CRM.' },
    ],
    theyWin: [
      { t: 'Depth of company data', d: 'Org charts, firmographics and technology data go far beyond a business name, website, phone and email.' },
      { t: 'Intent signals', d: 'ZoomInfo can show which accounts appear to be researching a topic. Scrappx does not offer intent data.' },
      { t: 'Enterprise integrations', d: 'Tight CRM and marketing-automation integrations suit large teams with a defined process.' },
    ],
    chooseScrappx: ['Your market is local businesses, not enterprise accounts', 'You want to start today without a contract', 'You need a list, not a full platform'],
    chooseThem: ['You run enterprise account-based sales', 'You rely on intent data and org charts', 'You need deep CRM-native workflows'],
    faqs: [
      { q: 'What is a cheaper ZoomInfo alternative for local leads?', a: 'If you only need local business contacts, Scrappx lets you generate lists by industry and ZIP code with a free account to start, and you can contact the team for larger volumes. Compare current plans on each vendor site, since pricing changes.' },
      { q: 'Does Scrappx have intent data like ZoomInfo?', a: 'No. Scrappx returns local business names, websites, phone numbers and emails when publicly listed. It does not provide intent signals, org charts or firmographic scoring.' },
    ],
    related: ['apollo-alternative', 'cognism-alternative', 'uplead-alternative'],
  },
  {
    slug: 'lusha-alternative',
    name: 'Lusha',
    short: 'Lusha',
    category: 'Contact lookup and browser extension',
    tagline: 'Lusha finds one person at a time. Scrappx builds whole lists of local businesses at once.',
    metaDesc:
      'Compare Scrappx and Lusha. See which is the better Lusha alternative for building local business lead lists by city or ZIP code and exporting to Excel.',
    keywords: 'Lusha alternative, Lusha alternatives, Scrappx vs Lusha, find business phone numbers, local business email finder',
    summary:
      'Lusha is known for its browser extension that reveals contact details for professionals while you browse profiles and company sites. It is credit-based and person-focused.',
    bestFor: 'Reps who look up individual decision makers one by one while researching accounts.',
    cells: {
      focus: 'Contact lookup for individual professionals',
      data: 'Managed contact database accessed via extension, app and API',
      location: 'Person and company filters; not ZIP-code batch search',
      contact: 'Professional emails and phone numbers tied to people',
      outreach: 'Limited; mainly lookup and CRM sync',
      pricing: 'Free tier plus credit-based paid plans',
      setup: 'Install extension, connect sources, spend credits per lookup',
    },
    scrappxWins: [
      { t: 'Lists, not lookups', d: 'You get a full list for a territory in one run instead of revealing contacts one at a time.' },
      { t: 'No browsing required', d: 'You do not need to visit profiles or sites to collect contacts. Pick the industry and place and let the search run.' },
      { t: 'Business-level contacts', d: 'Ideal when the goal is the business inbox and main phone line of a local shop or clinic.' },
      { t: 'Batch by ZIP code', d: 'Cover a whole sales territory by adding ZIP codes, with duplicates merged automatically.' },
    ],
    theyWin: [
      { t: 'Person-level contact data', d: 'If you need the mobile number or work email of a named manager, Lusha targets that directly.' },
      { t: 'Works inside your browsing', d: 'The extension is handy for reps who research accounts manually all day.' },
      { t: 'Wide professional coverage', d: 'Strong for white-collar roles at established companies.' },
    ],
    chooseScrappx: ['You want hundreds of local businesses at once', 'You sell to shops, clinics and trades', 'You prefer one clean export'],
    chooseThem: ['You research named individuals', 'You live in the browser while prospecting', 'You need direct professional numbers'],
    faqs: [
      { q: 'Does Scrappx find personal mobile numbers like Lusha?', a: 'No. Scrappx collects business-level contact details such as the website, phone and email when they are publicly listed. It is designed for local business outreach, not person-level lookups.' },
      { q: 'Which is better for bulk local lists, Lusha or Scrappx?', a: 'Scrappx is built for bulk lists by industry and ZIP code. Lusha is better when you already know the person you want to contact and need their details.' },
    ],
    related: ['rocketreach-alternative', 'hunter-alternative', 'apollo-alternative'],
  },
  {
    slug: 'hunter-alternative',
    name: 'Hunter.io',
    short: 'Hunter',
    category: 'Email finder and verifier',
    tagline: 'Hunter finds emails for domains you already have. Scrappx finds the businesses first.',
    metaDesc:
      'Hunter.io alternative for local business leads: compare Scrappx and Hunter on finding businesses, collecting emails and exporting lists by city or ZIP code.',
    keywords: 'Hunter.io alternative, Hunter alternative, Scrappx vs Hunter, email finder for local businesses, find business emails by industry',
    summary:
      'Hunter.io finds and verifies email addresses for a company domain and offers outreach campaigns. You normally start with a list of domains or company names.',
    bestFor: 'People who already have a list of companies and need verified emails for them.',
    cells: {
      focus: 'Email finder, verifier and outreach campaigns',
      data: 'Email data discovered and verified per company domain',
      location: 'Domain-based; you supply the companies to look up',
      contact: 'Email addresses with confidence and verification status',
      outreach: 'Yes: campaigns and follow-ups',
      pricing: 'Free tier plus paid plans based on monthly search and verification limits',
      setup: 'Bring your own domains or company list',
    },
    scrappxWins: [
      { t: 'It finds the businesses for you', d: 'Hunter needs domains as input. Scrappx starts from an industry and a place and builds the business list first.' },
      { t: 'Territory search', d: 'Search a country, town or up to 50 ZIP codes and receive one merged list.' },
      { t: 'Phone numbers too', d: 'Alongside website and email, the list includes the phone number when publicly listed, which helps for cold calling.' },
      { t: 'One step instead of two', d: 'Prospect discovery and contact collection happen in the same search.' },
    ],
    theyWin: [
      { t: 'Email verification', d: 'Hunter is built around verifying addresses and showing confidence, which reduces bounces.' },
      { t: 'Domain-level coverage', d: 'For a known company list it can surface many addresses at a domain.' },
      { t: 'Campaigns included', d: 'You can send and follow up from the same account.' },
    ],
    chooseScrappx: ['You do not yet have a list of companies', 'You want phone and email together', 'You prospect by city or ZIP code'],
    chooseThem: ['You already have a list of domains', 'You need verified email addresses', 'You want built-in campaigns'],
    faqs: [
      { q: 'Can Scrappx replace Hunter.io?', a: 'For discovering local businesses and collecting their public contact details, yes. If your main need is verifying a known list of emails or running campaigns, Hunter covers features Scrappx does not.' },
      { q: 'Do I need a list of domains to use Scrappx?', a: 'No. Choose an industry and a location, and Scrappx finds the businesses and collects their website, phone and email when publicly listed.' },
    ],
    related: ['snov-alternative', 'lusha-alternative', 'outscraper-alternative'],
  },
  {
    slug: 'seamless-ai-alternative',
    name: 'Seamless.AI',
    short: 'Seamless.AI',
    category: 'Real-time B2B contact search',
    tagline: 'Seamless.AI targets sales reps who prospect by role. Scrappx targets teams who prospect by territory.',
    metaDesc:
      'Seamless.AI alternative for local business leads. Compare Scrappx and Seamless.AI on location search, phone and email data, workflow and Excel export.',
    keywords: 'Seamless.AI alternative, Seamless AI alternative, Scrappx vs Seamless.AI, local lead generation, business contact finder',
    summary:
      'Seamless.AI is a B2B contact search tool aimed at sales teams, with real-time lookup of professionals and companies, plus browser and CRM integrations.',
    bestFor: 'Sales reps who prospect by role and company and want contact data on demand.',
    cells: {
      focus: 'B2B contact and company search for sales teams',
      data: 'Contact data surfaced through its search engine and database',
      location: 'Company and person location filters',
      contact: 'Professional emails, phone numbers and company details',
      outreach: 'Integrations and extension; outreach mostly via connected tools',
      pricing: 'Free trial plus credit-based paid plans',
      setup: 'Account setup, filters and integrations',
    },
    scrappxWins: [
      { t: 'Built around places', d: 'Every search is scoped to a country, town or ZIP code, which suits territory-based selling.' },
      { t: 'Industry pages with keywords ready', d: 'Open a page such as dentist leads or plumber leads and the search keyword is already filled in.' },
      { t: 'Light to learn', d: 'Fewer filters and fewer decisions. Most people run their first search in a couple of minutes.' },
      { t: 'Shopify and custom queries too', d: 'The same account also finds Shopify stores and supports free-text custom queries.' },
    ],
    theyWin: [
      { t: 'Role-based prospecting', d: 'Searching by job function and seniority is a core strength of person-level tools.' },
      { t: 'Browser and CRM integrations', d: 'Useful for reps who work inside their CRM all day.' },
      { t: 'Broader B2B scope', d: 'Covers larger companies and a wide range of roles.' },
    ],
    chooseScrappx: ['Your buyers are local businesses', 'You want a territory list fast', 'You want Shopify store leads as well'],
    chooseThem: ['You prospect by role and seniority', 'You work from CRM integrations', 'You sell to bigger companies'],
    faqs: [
      { q: 'Is Scrappx a Seamless.AI alternative for small businesses?', a: 'It can be, when your buyers are local small businesses. Scrappx lists local businesses by industry and ZIP code with public contact details, while Seamless.AI focuses on professionals and companies across B2B.' },
      { q: 'Can I export Scrappx leads like in Seamless.AI?', a: 'Yes. Scrappx exports your lead list to an Excel file that you can import into a CRM, a cold email tool or a dialer.' },
    ],
    related: ['apollo-alternative', 'uplead-alternative', 'lusha-alternative'],
  },
  {
    slug: 'outscraper-alternative',
    name: 'Outscraper',
    short: 'Outscraper',
    category: 'General data extraction service',
    tagline: 'Outscraper is a broad scraping service. Scrappx is a focused lead list builder with industry pages and ZIP batching.',
    metaDesc:
      'Outscraper alternative for local business leads: compare Scrappx and Outscraper on ZIP code batching, email and phone collection, and ease of use.',
    keywords: 'Outscraper alternative, Google Maps scraper alternative, Scrappx vs Outscraper, local business scraper, scrape business emails and phones',
    summary:
      'Outscraper is a data extraction service offering many scrapers and an API, including tools for map and business listing data. It suits users who want flexible, raw extraction.',
    bestFor: 'Teams that want flexible data extraction across many sources, often with API access.',
    cells: {
      focus: 'General-purpose web and listing data extraction',
      data: 'Scrapers and API tasks you configure and run',
      location: 'Query-based; you build the location queries yourself',
      contact: 'Listing data, with extra enrichment options depending on the task',
      outreach: 'None; data delivery only',
      pricing: 'Usage-based, typically per record or task',
      setup: 'Configure queries and tasks, then download results',
    },
    scrappxWins: [
      { t: 'Ready-made industry pages', d: 'Pick dentists, plumbers, law firms or another listed industry and the keyword is already set.' },
      { t: 'ZIP batching with auto de-duplication', d: 'Add up to 50 ZIP codes and Scrappx merges the results into one clean list.' },
      { t: 'Less configuration', d: 'Fewer tasks to design and fewer fields to map before you get a usable list.' },
      { t: 'Lead-focused workflow', d: 'The whole product is organised around business leads, not general data extraction.' },
    ],
    theyWin: [
      { t: 'Flexibility', d: 'A broad toolbox of scrapers suits custom data projects beyond lead lists.' },
      { t: 'API access', d: 'Developers can wire extraction directly into their own systems.' },
      { t: 'More data sources', d: 'Useful when you need data other than business contact lists.' },
    ],
    chooseScrappx: ['You want leads, not a general scraper', 'You prefer ready-made industry searches', 'You want ZIP territories merged for you'],
    chooseThem: ['You need a broad scraping toolbox', 'You want API-first extraction', 'You collect many kinds of data'],
    faqs: [
      { q: 'What is the difference between Scrappx and Outscraper?', a: 'Outscraper is a general data extraction service with many scrapers. Scrappx is a focused lead tool: choose an industry and a location, and it returns business names, websites, phone numbers and emails when publicly listed, with ZIP batching and de-duplication built in.' },
      { q: 'Is Scrappx a Google Maps scraper?', a: 'Scrappx finds local businesses by industry and location and collects public contact details from their websites. It is built to produce outreach-ready lead lists rather than raw map exports.' },
    ],
    related: ['apify-alternative', 'phantombuster-alternative', 'hunter-alternative'],
  },
  {
    slug: 'apify-alternative',
    name: 'Apify',
    short: 'Apify',
    category: 'Scraping and automation platform',
    tagline: 'Apify is a developer platform you assemble. Scrappx is a finished tool you just use.',
    metaDesc:
      'Apify alternative for lead generation without code. Compare Scrappx and Apify on setup time, local business leads, ZIP code search and Excel export.',
    keywords: 'Apify alternative, Apify Google Maps scraper alternative, Scrappx vs Apify, no-code lead scraper, local business lead scraper',
    summary:
      'Apify is a platform for web scraping and automation with a marketplace of ready-made scrapers called Actors, plus tools for developers to build their own.',
    bestFor: 'Developers and technical teams who want to customise or build scrapers.',
    cells: {
      focus: 'Scraping and automation platform with a scraper marketplace',
      data: 'Scrapers (Actors) you choose, configure and run',
      location: 'Depends on the scraper and its inputs',
      contact: 'Depends on the scraper chosen; may need extra steps for emails',
      outreach: 'None built in; integrations available',
      pricing: 'Usage-based plans with monthly platform credits',
      setup: 'Pick a scraper, set inputs, manage runs and datasets',
    },
    scrappxWins: [
      { t: 'No code, no tuning', d: 'You do not need to choose a scraper, set proxies or manage runs. Scrappx is one purpose-built flow.' },
      { t: 'Contacts in the same list', d: 'Website, phone and email come together in one export when publicly listed.' },
      { t: 'Industry and ZIP built in', d: 'Territory search and de-duplication are part of the product, not something you configure.' },
      { t: 'Friendly for non-technical teams', d: 'Sales and marketing users can run searches without developer help.' },
    ],
    theyWin: [
      { t: 'Total flexibility', d: 'You can scrape almost any site and build custom automation.' },
      { t: 'Developer tooling', d: 'Scheduling, APIs and storage suit engineering teams.' },
      { t: 'Large scraper marketplace', d: 'Many ready-made scrapers for different sites and data types.' },
    ],
    chooseScrappx: ['You want leads without technical setup', 'Your team is sales or marketing', 'You need ZIP territory lists'],
    chooseThem: ['You build custom scrapers', 'You need APIs and scheduling', 'You scrape many different sites'],
    faqs: [
      { q: 'Is Scrappx easier than Apify for lead generation?', a: 'For local business leads, yes. Scrappx is a finished tool with industry and location inputs. Apify offers more flexibility but expects you to choose and configure scrapers.' },
      { q: 'Do I need to code to use Scrappx?', a: 'No. You choose an industry or type a custom query, pick a country, town or ZIP codes, and download the results as an Excel file.' },
    ],
    related: ['outscraper-alternative', 'phantombuster-alternative', 'hunter-alternative'],
  },
  {
    slug: 'phantombuster-alternative',
    name: 'PhantomBuster',
    short: 'PhantomBuster',
    category: 'Social and web automation',
    tagline: 'PhantomBuster automates social platforms. Scrappx builds local business lists from public web data.',
    metaDesc:
      'PhantomBuster alternative for local business leads. Compare Scrappx and PhantomBuster on lead sources, setup, ZIP code search and Excel export.',
    keywords: 'PhantomBuster alternative, PhantomBuster alternatives, Scrappx vs PhantomBuster, lead scraper without LinkedIn, local business lead list',
    summary:
      'PhantomBuster provides automations, called Phantoms, that collect data and perform actions on platforms such as LinkedIn and other websites, typically running against your own account.',
    bestFor: 'Growth teams automating social prospecting and data collection workflows.',
    cells: {
      focus: 'Automation of social and web actions and data collection',
      data: 'Automations that run against social profiles and web pages',
      location: 'Depends on the automation and the profiles or searches you feed it',
      contact: 'Profile data; emails often need extra enrichment steps',
      outreach: 'Yes for social actions, through its automations',
      pricing: 'Subscription plans based on execution time and automation slots',
      setup: 'Connect accounts, configure Phantoms and schedule runs',
    },
    scrappxWins: [
      { t: 'No social account needed', d: 'Scrappx uses public web data about businesses. You do not need to connect or risk a personal social profile.' },
      { t: 'Built for local businesses', d: 'Most local service businesses are not well represented on professional networks, but they all want customers and have a website or phone.' },
      { t: 'Simple, one-screen flow', d: 'There are no automations to chain together or schedules to manage.' },
      { t: 'Territory lists', d: 'Search by town or ZIP code and get one merged list.' },
    ],
    theyWin: [
      { t: 'Social automation', d: 'If your workflow is outreach on social platforms, PhantomBuster covers actions Scrappx does not.' },
      { t: 'Workflow chaining', d: 'You can combine automations into multi-step flows.' },
      { t: 'Profile-level data', d: 'Good for collecting data about individuals and audiences.' },
    ],
    chooseScrappx: ['You sell to local businesses', 'You want to avoid automating a personal profile', 'You want a list in minutes'],
    chooseThem: ['You automate social outreach', 'You need multi-step workflows', 'You target individuals on social platforms'],
    faqs: [
      { q: 'Does Scrappx need my LinkedIn or social login?', a: 'No. Scrappx searches public web data and requires only a Scrappx account. It never asks you to connect a social profile.' },
      { q: 'Is Scrappx an alternative to PhantomBuster?', a: 'For building local business lead lists, yes. For automating social media actions, PhantomBuster does something different and you may use both.' },
    ],
    related: ['apify-alternative', 'outscraper-alternative', 'lusha-alternative'],
  },
  {
    slug: 'snov-alternative',
    name: 'Snov.io',
    short: 'Snov.io',
    category: 'Email finder and outreach suite',
    tagline: 'Snov.io is an email finder plus drip campaigns. Scrappx is the discovery step that builds the list first.',
    metaDesc:
      'Snov.io alternative for finding local business leads. Compare Scrappx and Snov.io on prospect discovery, emails, phone numbers and Excel export.',
    keywords: 'Snov.io alternative, Snov alternative, Scrappx vs Snov.io, find local business emails, lead list builder',
    summary:
      'Snov.io combines an email finder, email verifier and drip campaigns in one suite, with a browser extension and CRM features.',
    bestFor: 'Small teams that want email finding, verification and sequences under one subscription.',
    cells: {
      focus: 'Email finder, verifier, drip campaigns and light CRM',
      data: 'Email finding by domain, name or profile, plus verification',
      location: 'Not a location-first search',
      contact: 'Emails with verification status; some profile data',
      outreach: 'Yes: drip campaigns and sequences',
      pricing: 'Free tier plus monthly credit-based plans',
      setup: 'Import prospects, find and verify emails, build campaigns',
    },
    scrappxWins: [
      { t: 'Discovery included', d: 'You do not need to bring prospects. Scrappx finds the local businesses and their contact details.' },
      { t: 'ZIP-based territory search', d: 'Run several ZIP codes in one job and receive a merged list.' },
      { t: 'Phone numbers included', d: 'The list includes phone numbers when they are public, which helps for calling.' },
      { t: 'Quick start', d: 'No import step or credit planning before the first search.' },
    ],
    theyWin: [
      { t: 'Verification and sequences', d: 'Snov.io verifies emails and sends drip campaigns from one tool.' },
      { t: 'Light CRM features', d: 'Manage prospects and campaign steps in one place.' },
      { t: 'Domain and profile lookups', d: 'Good when you already have names or domains to enrich.' },
    ],
    chooseScrappx: ['You need to discover businesses first', 'You work by city or ZIP', 'You want phones as well as emails'],
    chooseThem: ['You have prospects to enrich', 'You want verification and drips together', 'You want a light CRM included'],
    faqs: [
      { q: 'Can I use Scrappx with Snov.io?', a: 'Yes. Use Scrappx to build a local business list, export to Excel, then import it into Snov.io or any other tool for verification and outreach.' },
      { q: 'Which is better for discovering local prospects?', a: 'Scrappx, because it starts from industry and location. Snov.io is stronger once you already have prospects and want to verify and email them.' },
    ],
    related: ['hunter-alternative', 'lusha-alternative', 'apollo-alternative'],
  },
  {
    slug: 'uplead-alternative',
    name: 'UpLead',
    short: 'UpLead',
    category: 'Verified B2B contact database',
    tagline: 'UpLead sells verified B2B contacts by firmographics. Scrappx builds local lists by industry and place.',
    metaDesc:
      'UpLead alternative for local business leads. Compare Scrappx and UpLead on data model, location targeting, phone and email data and Excel export.',
    keywords: 'UpLead alternative, UpLead alternatives, Scrappx vs UpLead, B2B leads by ZIP code, local business email list',
    summary:
      'UpLead is a B2B contact database that emphasises verified data and offers filters such as industry, company size and technologies used.',
    bestFor: 'B2B teams that segment by firmographics and technology and want verified contacts.',
    cells: {
      focus: 'Verified B2B contact database with firmographic filters',
      data: 'Managed database with verification and enrichment',
      location: 'Country, state and city filters at company level',
      contact: 'Business emails, phone numbers and company attributes',
      outreach: 'Integrations; outreach through connected tools',
      pricing: 'Credit-based subscription plans',
      setup: 'Choose filters, spend credits, export lists',
    },
    scrappxWins: [
      { t: 'ZIP-level granularity', d: 'Go below city level with ZIP codes for a tighter sales territory.' },
      { t: 'Small local businesses', d: 'Designed for the shops, clinics and trades that rarely appear in firmographic filters.' },
      { t: 'On-demand search', d: 'Searches run live instead of drawing from a fixed database.' },
      { t: 'Industry landing pages', d: 'Quick-start pages for common local industries with the keyword preset.' },
    ],
    theyWin: [
      { t: 'Firmographic filters', d: 'Company size, revenue and technology filters help segment larger B2B accounts.' },
      { t: 'Verification emphasis', d: 'A managed database with verification can reduce bounced emails.' },
      { t: 'Job-title coverage', d: 'Contacts are tied to roles at companies.' },
    ],
    chooseScrappx: ['You sell to small local businesses', 'You segment by ZIP code', 'You want live results'],
    chooseThem: ['You segment by company size and tech', 'You want verified person-level contacts', 'You sell to mid-size companies'],
    faqs: [
      { q: 'Is Scrappx an alternative to UpLead?', a: 'For local business lead lists, yes. UpLead is stronger for firmographic segmentation of larger companies, while Scrappx is stronger for territory-based lists of local businesses.' },
      { q: 'Does Scrappx verify emails?', a: 'Scrappx collects phone numbers and emails that are publicly listed on a business website. It does not run a separate email verification step, so verify before large sends if deliverability matters.' },
    ],
    related: ['zoominfo-alternative', 'seamless-ai-alternative', 'apollo-alternative'],
  },
  {
    slug: 'rocketreach-alternative',
    name: 'RocketReach',
    short: 'RocketReach',
    category: 'Professional contact lookup',
    tagline: 'RocketReach looks up professionals by name. Scrappx builds lists of local businesses by place.',
    metaDesc:
      'RocketReach alternative for local business leads. Compare Scrappx and RocketReach on bulk lists, ZIP code targeting, contact data and Excel export.',
    keywords: 'RocketReach alternative, RocketReach alternatives, Scrappx vs RocketReach, find business contact details, local business lead generation',
    summary:
      'RocketReach is a lookup service for professionals’ emails and phone numbers, searchable by name, title and company, with API and CRM integrations.',
    bestFor: 'Recruiters, sales reps and PR teams who look up specific people.',
    cells: {
      focus: 'Lookup of professional emails and phone numbers',
      data: 'Managed contact database searchable by person and company',
      location: 'Person and company location filters',
      contact: 'Professional emails, phone numbers and social profiles',
      outreach: 'Integrations and limited outreach features',
      pricing: 'Monthly plans with lookup credits',
      setup: 'Search for people, reveal contacts, export',
    },
    scrappxWins: [
      { t: 'Built for bulk local lists', d: 'Get a whole territory list in one run instead of looking up contacts one at a time.' },
      { t: 'Search by industry', d: 'You do not need names or companies in advance. Choose the industry and the place.' },
      { t: 'ZIP code batching', d: 'Add up to 50 ZIP codes and get one merged list.' },
      { t: 'Business-first output', d: 'Website, phone and email for the business itself, ready for local outreach.' },
    ],
    theyWin: [
      { t: 'Specific people', d: 'When you need a named individual, a person-level lookup is the right fit.' },
      { t: 'API and integrations', d: 'Useful for embedding lookups in other systems.' },
      { t: 'Wide professional coverage', d: 'Strong for corporate roles.' },
    ],
    chooseScrappx: ['You want territory lists of local businesses', 'You do not know the contact names', 'You need many leads fast'],
    chooseThem: ['You search for specific people', 'You need professional profiles', 'You embed lookups via API'],
    faqs: [
      { q: 'Can Scrappx find the owner’s name like RocketReach?', a: 'Scrappx focuses on business-level data: name, website, phone and email when publicly listed. If you need a named individual, combine a Scrappx list with a person-lookup tool.' },
      { q: 'Which suits cold calling local shops?', a: 'Scrappx, because every result is a local business with a phone number when one is publicly listed, grouped by the territory you choose.' },
    ],
    related: ['lusha-alternative', 'apollo-alternative', 'hunter-alternative'],
  },
  {
    slug: 'cognism-alternative',
    name: 'Cognism',
    short: 'Cognism',
    category: 'Enterprise sales intelligence',
    tagline: 'Cognism serves enterprise sales with compliance-focused data. Scrappx serves local-market prospecting.',
    metaDesc:
      'Cognism alternative for local business leads. Compare Scrappx and Cognism on ZIP code search, contact data, onboarding and export options.',
    keywords: 'Cognism alternative, Cognism alternatives, Scrappx vs Cognism, UK business leads, local business leads by ZIP code',
    summary:
      'Cognism is a sales intelligence platform for B2B teams, known for direct-dial data and a compliance-focused approach, and sold through a sales-led process.',
    bestFor: 'Enterprise and mid-market sales teams that need direct dials and compliance assurance.',
    cells: {
      focus: 'Enterprise sales intelligence with direct dials and compliance focus',
      data: 'Managed global B2B database with enrichment',
      location: 'Account and contact location filters',
      contact: 'Direct-dial phone numbers, emails and company data',
      outreach: 'Integrations with sales engagement tools',
      pricing: 'Quote-based, sales-led',
      setup: 'Sales-led onboarding and integrations',
    },
    scrappxWins: [
      { t: 'Self-serve start', d: 'Create an account and run a search without a sales process.' },
      { t: 'Local-first design', d: 'Search by town or ZIP code for small businesses, instead of filtering enterprise accounts.' },
      { t: 'UK, US and Canada local search', d: 'Custom industry searches cover the United States, Canada and the United Kingdom.' },
      { t: 'Simple export', d: 'Download an Excel file and use it in any tool you like.' },
    ],
    theyWin: [
      { t: 'Direct-dial data', d: 'Cognism is known for mobile and direct numbers of decision makers.' },
      { t: 'Compliance posture', d: 'Teams with strict data-governance needs may favour a vendor built around it.' },
      { t: 'Global enterprise coverage', d: 'Broader international and enterprise account coverage.' },
    ],
    chooseScrappx: ['You sell to local businesses', 'You want to start without a sales call', 'You need territory-based lists'],
    chooseThem: ['You need direct dials for executives', 'You have strict compliance requirements', 'You sell to enterprise accounts'],
    faqs: [
      { q: 'Does Scrappx cover the UK like Cognism?', a: 'Scrappx custom industry searches cover the United Kingdom, the United States and Canada, with towns and ZIP or postal-style batching where available. Cognism covers a wider range of countries and enterprise accounts.' },
      { q: 'Is Scrappx GDPR compliant?', a: 'Scrappx collects publicly listed business contact details. You remain responsible for how you use them, including local rules on outreach. Review the rules that apply to your market before you send campaigns.' },
    ],
    related: ['zoominfo-alternative', 'apollo-alternative', 'uplead-alternative'],
  },
];

export function getCompetitor(slug) {
  return COMPETITORS.find((c) => c.slug === slug);
}

export const getCompareUrl = (slug) => `/compare/${slug}`;

export function getCompareTitle(c) {
  return `${c.name} Alternative: Scrappx vs ${c.short} for Local Leads`;
}

// Page <title>: kept near 60 characters.
export function getCompareMetaTitle(c) {
  const t = `${c.name} Alternative for Local Business Leads | Scrappx`;
  return t.length <= 64 ? t : `${c.short} Alternative for Local Leads | Scrappx`;
}

export function getCompareFaqs(c) {
  return [
    ...c.faqs,
    {
      q: `When should I choose ${c.name} instead of Scrappx?`,
      a: `${c.name} is a better fit when: ${c.chooseThem.join('; ').toLowerCase()}. Scrappx is the better fit when: ${c.chooseScrappx.join('; ').toLowerCase()}.`,
    },
    {
      q: `What data does Scrappx return compared with ${c.name}?`,
      a: `Scrappx returns the business name and website, plus phone number and email address when they are publicly listed, filtered by country, town or ZIP code and exportable to Excel. ${c.name} focuses on ${c.cells.focus.toLowerCase()}.`,
    },
    {
      q: `How do I try the ${c.short} alternative?`,
      a: 'Create a free Scrappx account, open an industry page such as dentist leads or plumber leads (or type a custom query), choose a location and run the search. Results appear as they are found and download as an Excel file.',
    },
  ];
}

export const COMPARE_DISCLAIMER =
  'Comparison based on publicly available information as of December 2026. Products, features and pricing change often, so check each vendor’s website for current details. All product names and trademarks belong to their respective owners. Scrappx is not affiliated with or endorsed by any company named here.';

// Industry pages linked from every comparison for internal linking.
export const COMPARE_INDUSTRY_SLUGS = ['dentist-leads', 'plumber-leads', 'real-estate-leads', 'law-firm-leads', 'restaurant-leads', 'hvac-leads'];