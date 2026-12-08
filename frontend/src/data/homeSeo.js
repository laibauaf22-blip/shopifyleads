// Homepage SEO copy. One source of truth used by BOTH:
//   - src/components/SeoContent.jsx (visible section on the landing page)
//   - scripts/prerender.mjs        (static HTML for Google, no JS needed)
// Edit the text here and both places update on the next build.
// Keep claims honest: no invented customer counts or guarantees.

export const HOME_META = {
  title: 'Scrappx: B2B Lead Lists with Phone & Email by City or ZIP',
  description:
    'Find local business leads by industry, city or ZIP code. Get business names, websites, phone numbers and emails for dentists, plumbers, real estate agents, law firms and more, then export to Excel.',
  keywords:
    'business leads scraper, B2B lead generation, local business leads, lead list by ZIP code, business email and phone finder, export leads to Excel, Shopify leads',
};

export const HOME_SEO_SECTIONS = [
  {
    id: 'what-is',
    heading: 'What is a business leads scraper?',
    intro:
      'A business leads scraper finds companies for you and collects their contact details into one list. Choose an industry and a location, and get matching local businesses with website, phone and email when publicly listed. Built for B2B outreach by agencies, freelancers, SaaS teams and sales reps.',
    items: [
      { icon: 'search', t: 'Industry + location search', d: 'Target the exact market and territory you sell to.' },
      { icon: 'contact', t: 'Public contact details', d: 'Websites, phones and emails when publicly listed.' },
      { icon: 'download', t: 'Export to Excel', d: 'Load the list straight into your CRM or email tool.' },
    ],
  },
  {
    id: 'how-to-find-leads',
    heading: 'How to find local business leads by city or ZIP code',
    intro: 'Build a targeted lead list in four simple steps.',
    items: [
      { t: 'Pick an industry', d: 'Dentists, plumbers, law firms, restaurants and many more.' },
      { t: 'Choose a location', d: 'Select a country, then a town or up to 50 ZIP codes.' },
      { t: 'Run the search', d: 'Watch matching businesses appear as they are found.' },
      { t: 'Export to Excel', d: 'Download the finished list for your CRM or email tool.' },
    ],
    note: 'Searching by ZIP code keeps every list tied to a real sales territory, and duplicates across ZIP codes are merged automatically.',
  },
  {
    id: 'data-you-get',
    heading: 'What data you get with every lead list',
    items: [
      { icon: 'building', t: 'Business name', d: 'The company you are reaching out to.' },
      { icon: 'globe', t: 'Website URL', d: 'Link to the business website.' },
      { icon: 'phone', t: 'Phone number', d: 'When publicly listed.' },
      { icon: 'mail', t: 'Email address', d: 'When publicly listed.' },
      { icon: 'pin', t: 'Location-scoped results', d: 'By country, town or ZIP code.' },
      { icon: 'download', t: 'One-click Excel export', d: 'Ready for your CRM or outreach tool.' },
    ],
  },
  {
    id: 'who-uses',
    heading: 'Who uses business lead lists?',
    intro: 'If you sell to local service businesses or online stores, a clean, location-filtered contact list is the fastest way to start conversations.',
    items: [
      { icon: 'megaphone', t: 'Marketing & web agencies', d: 'Find local businesses that need a new website, SEO or ads.' },
      { icon: 'code', t: 'SaaS & software companies', d: 'Reach niche industries with a product built for them.' },
      { icon: 'user', t: 'Freelancers', d: 'Fill your pipeline with prospects in a single city.' },
      { icon: 'phone', t: 'Sales teams', d: 'Plan territory-based cold calling and email campaigns.' },
    ],
  },
  {
    id: 'shopify-leads',
    heading: 'Shopify store leads for e-commerce outreach',
    intro:
      'Selling to e-commerce brands? The Shopify leads tool finds Shopify stores by niche and country, using Google search or the Shopify catalog, and gives you store contact details you can export. Ideal for agencies and app developers who pitch to online store owners.',
    cta: { label: 'Find Shopify leads', to: '/generate' },
  },
];

export const HOME_FAQS = [
  {
    q: 'What is Scrappx?',
    a: 'A lead generation tool that finds local businesses by industry, country, city or ZIP code, then collects each business name, website, phone number and email address into one exportable list.',
  },
  {
    q: 'Which industries can I find leads for?',
    a: 'There are ready-made pages for dentists, medical clinics, salons, plumbers, electricians, real estate agents, law firms, accountants, restaurants, gyms and photographers. Each page has its search keyword already filled in, and you can also type your own custom query.',
  },
  {
    q: 'What data do I get for each lead?',
    a: 'Business name and website, plus phone number and email address when they are publicly listed. Everything can be exported as an Excel file.',
  },
  {
    q: 'Can I search by city or ZIP code?',
    a: 'Yes. Choose a country, then add a town, or add up to 50 ZIP codes to run one search per ZIP and merge the results without duplicates. That keeps your list tied to a real sales territory.',
  },
  {
    q: 'Which countries are supported?',
    a: 'Custom industry searches currently cover the United States (+1), Canada (+1), and United Kingdom (+44). The Shopify catalog search supports a wider list of countries.',
  },
  {
    q: 'Can I still find Shopify stores?',
    a: 'Yes. The original Shopify lead tool is still available from the "Shopify leads" link after you log in. It finds Shopify stores by niche and country, via Google search or the Shopify catalog.',
  },
  {
    q: 'How is Scrappx different from Apollo, ZoomInfo or Lusha?',
    a: 'Apollo, ZoomInfo and Lusha are person-level B2B contact databases built for prospecting by job title. Scrappx is location-first: choose an industry and a country, town or ZIP codes, and it finds local businesses with website, phone and email when publicly listed. Many teams use both. See the comparison pages for details.',
  },
  {
    q: 'Is my search data stored anywhere?',
    a: 'Each search runs as its own job. Your leads are saved to your account so you can view or export them, and you need a free account to start a search.',
  },
];