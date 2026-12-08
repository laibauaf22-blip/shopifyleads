// ---------------------------------------------------------------------------
// blogPosts.js — single source of truth for the /blog section.
//
// ADD A NEW POST = add ONE object to BLOG_POSTS below. Nothing else:
//   - /blog (BlogPage.jsx) lists it automatically
//   - /blog/<slug> (BlogPostPage.jsx) renders it automatically
//   - scripts/prerender.mjs writes dist/blog/<slug>.html + sitemap.xml
//
// Fields
//   slug      URL part -> /blog/<slug>
//   title     H1 of the article
//   metaTitle <title> tag (aim <= 60 chars, keyword first)
//   metaDesc  meta description (aim <= 155 chars)
//   keywords  comma separated (meta keywords + internal reference)
//   category  one of the labels shown as filter chips on /blog
//   icon      key of ICONS in components/BlogCard.jsx
//   date      ISO date (YYYY-MM-DD) published, updated optional
//   excerpt   1-2 sentence summary for cards
//   intro     opening paragraph (supports [text](/link) inline links)
//   sections  [{ id, h2, blocks: [...] }]
//             block = { p } | { h3 } | { ul: [] } | { ol: [{t,d}] }
//                   | { note, label? } | { quote, label? }
//   faqs      [{ q, a }]  -> FAQ accordion + FAQPage JSON-LD
//   industries  slugs from data/industries.js shown as "related lead lists"
// ---------------------------------------------------------------------------

import { REGION_POSTS } from './blogRegionPosts.js';

export const BLOG_POSTS = [
  {
    slug: 'how-to-find-b2b-leads',
    title: 'How to Find B2B Leads in 2026: 9 Methods That Actually Work',
    metaTitle: 'How to Find B2B Leads: 9 Methods That Work in 2026',
    metaDesc:
      'Learn how to find B2B leads with 9 proven methods: local lead lists, ZIP code targeting, LinkedIn, referrals, cold email and SEO. Practical steps for 2026.',
    keywords:
      'how to find B2B leads, B2B lead generation, B2B lead generation strategies, find business leads, lead generation for small business, B2B prospecting',
    category: 'Lead Generation',
    icon: 'target',
    date: '2026-11-12',
    excerpt:
      'A practical, no-fluff guide to B2B prospecting: nine methods to find qualified business leads, plus how to qualify them before you spend time on outreach.',
    intro:
      `Finding B2B leads is the first job of every agency, freelancer, SaaS team and sales rep, and it is usually the slowest one. The good news: you do not need a huge budget. You need a clear idea of who you sell to, a reliable way to build lists, and a repeatable outreach routine. Here are nine methods you can start using this week.`,
    sections: [
      {
        id: 'what-is-a-b2b-lead',
        h2: 'What is a B2B lead?',
        blocks: [
          { p: `A B2B lead is a business (and ideally a decision maker inside it) that could realistically buy what you sell. A good lead has three things: a fit with your offer, a way to contact them, and a reason to talk now. A name and a website alone is a prospect; a name, website, phone number and email in your target city is a lead you can act on today.` },
        ],
      },
      {
        id: 'b2b-lead-generation-methods',
        h2: '9 ways to find B2B leads',
        blocks: [
          { h3: '1. Define your ideal customer first' },
          { p: `Write down the industry, company size, location and the problem you solve. "Dentists in Texas with an outdated website" is a target. "Small businesses" is not. A tight profile makes every later step faster and cheaper.` },
          { h3: '2. Build local business lead lists by industry' },
          { p: `The fastest way to get hundreds of relevant leads is to generate a list for one industry in one place. With the [Custom Query tool](/custom-query) you pick a keyword and a location and collect business names, websites, phone numbers and emails when they are publicly listed. Industry pages like [dentist leads](/dentist-leads) or [plumber leads](/plumber-leads) are ready-made starting points.` },
          { h3: '3. Target by ZIP code instead of whole countries' },
          { p: `Searching by ZIP code ties each list to a real sales territory and keeps results relevant. Read our full guide on [building a lead list by ZIP code](/blog/local-business-lead-list-by-zip-code).` },
          { h3: '4. Use LinkedIn and professional networks' },
          { p: `LinkedIn is strongest for reaching a named decision maker. Use it to find the right person at a company you already have on your list, then connect with a short, specific message rather than a pitch.` },
          { h3: '5. Search Google and Google Maps' },
          { p: `Searches such as "roofing company in Phoenix" show you businesses that already invest in being found. Check their websites for gaps you can fix: slow pages, no online booking, weak reviews or no contact form.` },
          { h3: '6. Ask for referrals and partnerships' },
          { p: `Your happiest clients know other businesses with the same problem. Ask for one introduction after every successful project, and partner with complementary providers who serve the same customers but sell something different.` },
          { h3: '7. Run targeted cold email' },
          { p: `Cold email still works when it is short, relevant and honest. Send fewer, better-researched messages. Our [cold email guide for local businesses](/blog/cold-email-local-businesses) includes subject lines and a template you can adapt.` },
          { h3: '8. Publish helpful content and rank for it' },
          { p: `Guides, checklists and comparison pages bring in buyers who are already searching for a solution. It is slower than outreach but compounds over time.` },
          { h3: '9. Join industry directories and communities' },
          { p: `Trade associations, local business groups and niche forums put you in front of owners who are open to vendors. Be useful first and the leads follow.` },
        ],
      },
      {
        id: 'how-to-qualify-b2b-leads',
        h2: 'How to qualify B2B leads before you reach out',
        blocks: [
          { p: `Not every lead deserves a message. Before you contact anyone, check these quickly:` },
          { ul: [
            `Does the business match your ideal customer profile (industry, size, location)?`,
            `Do you have a working website and a public phone number or email?`,
            `Is there a visible problem you can help with, such as a weak site or few reviews?`,
            `Is the business active, with recent posts, reviews or updates?`,
          ] },
          { note: `Sort your exported list in Excel by city or ZIP code and contact one territory at a time. You will learn faster and your follow-ups stay organised.`, label: 'Pro tip' },
        ],
      },
      {
        id: 'b2b-prospecting-mistakes',
        h2: 'Common B2B lead generation mistakes',
        blocks: [
          { ul: [
            `Buying old, recycled lists instead of generating fresh ones.`,
            `Sending the same generic message to every lead.`,
            `Targeting too broadly instead of one industry and one location.`,
            `Skipping follow-ups: most replies come after the second or third touch.`,
            `Ignoring email rules. Read [how to find business emails legally](/blog/find-business-emails-legally) before you send.`,
          ] },
        ],
      },
    ],
    faqs: [
      { q: 'What is the fastest way to find B2B leads?', a: 'Generate a list for one industry in one location. A scraper like Scrappx collects business names, websites, phone numbers and emails (when publicly listed) in minutes, so you can start outreach the same day.' },
      { q: 'How many B2B leads do I need?', a: 'Start with a focused list of 100 to 300 businesses in one niche and territory. It is better to contact a small, well-matched list properly than a huge list badly.' },
      { q: 'Are free lead generation methods enough?', a: 'Yes, to begin with. Referrals, Google searches and local lead lists cost little. Paid tools and ads help once you know which niche and message convert.' },
      { q: 'How do I find the email address of a business?', a: 'Check the business website contact page first. Many businesses publish a general address. Tools that scrape public contact pages can collect these for you in bulk.' },
    ],
    industries: ['dentist-leads', 'plumber-leads', 'real-estate-leads', 'law-firm-leads'],
  },

  {
    slug: 'local-business-lead-list-by-zip-code',
    title: 'How to Build a Local Business Lead List by City or ZIP Code',
    metaTitle: 'Local Business Lead List by ZIP Code: Step-by-Step',
    metaDesc:
      'Build a targeted local business lead list by city or ZIP code in 5 steps. Get names, websites, phones and emails, then export to Excel for outreach.',
    keywords:
      'local business leads, lead list by ZIP code, business leads by city, targeted lead list, local lead generation, export leads to Excel, ZIP code lead list',
    category: 'Local Leads',
    icon: 'map',
    date: '2026-11-19',
    excerpt:
      'Why ZIP code targeting beats country-wide scraping, and the exact five steps to build a clean, deduplicated local lead list you can export to Excel.',
    intro:
      `If you sell to local businesses, a list for "the whole country" is the wrong tool. Buyers cluster by city and neighbourhood, so your outreach should too. Building a lead list by city or ZIP code keeps your results relevant, easy to segment and simple to follow up.`,
    sections: [
      {
        id: 'why-zip-code-targeting',
        h2: 'Why target local leads by ZIP code?',
        blocks: [
          { ul: [
            `Territory focus: one ZIP code is one clear sales area.`,
            `Relevance: you can mention the neighbourhood in your message.`,
            `Better segmentation: compare response rates between areas.`,
            `Less noise: you avoid pulling thousands of unrelated results.`,
          ] },
        ],
      },
      {
        id: 'build-lead-list-steps',
        h2: 'How to build a lead list in 5 steps',
        blocks: [
          { ol: [
            { t: 'Choose one industry', d: `Pick a single niche such as dentists, roofers or restaurants. Browse the [industry lead lists](/#industries) for ideas.` },
            { t: 'Pick the country and town', d: `Select the country, then a town or city. For a wider area, add a batch of ZIP codes.` },
            { t: 'Add up to 50 ZIP codes', d: `The tool runs one search per ZIP code and merges results, so you cover a whole metro area without doing it by hand.` },
            { t: 'Run the search and watch results arrive', d: `Matching businesses appear as they are found, with website, phone and email when publicly listed.` },
            { t: 'Export to Excel', d: `Download the list and load it into your CRM or email tool. Duplicates across ZIP codes are merged automatically.` },
          ] },
        ],
      },
      {
        id: 'clean-and-organise-lead-list',
        h2: 'How to clean and organise your lead list',
        blocks: [
          { p: `A raw export is a starting point. Spend ten minutes improving it and your outreach will perform noticeably better.` },
          { ul: [
            `Remove rows with no website and no contact details.`,
            `Add a column for status: new, contacted, replied, not a fit.`,
            `Sort by city or ZIP code and work one territory at a time.`,
            `Note one personal detail per lead, such as a recent review or a missing feature on their site.`,
          ] },
          { note: `Some rows will have a phone but no email, and that is normal. Contact details are only collected when the business publishes them.`, label: 'Good to know' },
        ],
      },
      {
        id: 'best-industries-for-local-lead-lists',
        h2: 'Industries that work well for local lead lists',
        blocks: [
          { p: `Service businesses with a local customer base respond best, because they depend on being found nearby. Popular starting points include [dentists](/dentist-leads), [HVAC companies](/hvac-leads), [roofing contractors](/roofing-leads), [real estate agents](/real-estate-leads), [restaurants](/restaurant-leads) and [gyms](/gym-leads).` },
          { p: `Once you have your list, follow our guide to [cold email for local businesses](/blog/cold-email-local-businesses) to turn it into conversations.` },
        ],
      },
    ],
    faqs: [
      { q: 'Can I build a lead list for just one city?', a: 'Yes. Choose the country, type or select the town and run the search. Add ZIP codes when you want tighter control over the territory.' },
      { q: 'How many ZIP codes can I search at once?', a: 'Up to 50 ZIP codes in one run. Each ZIP is searched separately and the results are merged without duplicates.' },
      { q: 'What format can I export the leads in?', a: 'Leads export to Excel, so you can open them in Excel or Google Sheets and import them into most CRMs and email tools.' },
      { q: 'Why do some leads not have an email?', a: 'Phone and email are only collected when the business lists them publicly. Some businesses publish a phone number only.' },
    ],
    industries: ['hvac-leads', 'roofing-leads', 'real-estate-leads', 'restaurant-leads'],
  },

  {
    slug: 'cold-email-local-businesses',
    title: 'Cold Email to Local Businesses: Subject Lines, Template & Tips',
    metaTitle: 'Cold Email to Local Businesses: Templates & Tips',
    metaDesc:
      'Write cold emails local business owners actually answer. Get subject line ideas, a simple template, follow-up timing and mistakes to avoid. Free guide.',
    keywords:
      'cold email templates, cold email subject lines, cold outreach local businesses, B2B cold email, email outreach, cold email for agencies, follow up email',
    category: 'Cold Outreach',
    icon: 'mail',
    date: '2026-11-26',
    excerpt:
      'Short, specific and honest: how to write cold emails to local business owners, with subject line ideas, a copy-and-adapt template and a follow-up schedule.',
    intro:
      `Local business owners are busy and get a lot of generic pitches. A cold email that is short, specific to their business and easy to answer stands out. This guide covers subject lines, a simple template, follow-ups and the mistakes that get messages ignored.`,
    sections: [
      {
        id: 'cold-email-basics',
        h2: 'What makes a cold email work?',
        blocks: [
          { ul: [
            `Relevance: it mentions their business, city or a visible detail.`,
            `Brevity: 4 to 6 short sentences, readable on a phone.`,
            `One clear ask: a reply or a short call, never three things at once.`,
            `Honesty: no fake urgency, no pretending you know them.`,
          ] },
        ],
      },
      {
        id: 'cold-email-subject-lines',
        h2: 'Cold email subject line ideas',
        blocks: [
          { p: `Keep subject lines under about eight words and avoid anything that looks like a mass mailing. These patterns work for local outreach:` },
          { ul: [
            `Quick question about [business name]`,
            `Idea for [business name] in [city]`,
            `Noticed something on your website`,
            `Helping [industry] in [city] get more calls`,
          ] },
        ],
      },
      {
        id: 'cold-email-template',
        h2: 'A simple cold email template for local businesses',
        blocks: [
          { quote: `Hi [First name],\n\nI was looking at [business name] and noticed [specific observation, e.g. your booking page is hard to find on mobile].\n\nI help [industry] businesses in [city] fix this so more visitors turn into calls. Happy to send a two-minute breakdown for your site if useful.\n\nWould that be helpful?\n\n[Your name]\n[Company, address, and an easy way to opt out]`, label: 'Template' },
          { note: `Replace the bracketed parts for every lead. Spending one minute on a real observation beats sending a polished but generic message.`, label: 'Pro tip' },
        ],
      },
      {
        id: 'cold-email-follow-ups',
        h2: 'How and when to follow up',
        blocks: [
          { ol: [
            { t: 'Day 1: first email', d: `Short and specific, with one question.` },
            { t: 'Day 4: gentle follow-up', d: `Add one new piece of value, such as a quick tip or example.` },
            { t: 'Day 9: final nudge', d: `Politely close the loop and make it easy to say no.` },
          ] },
          { p: `Stop after three touches. If someone opts out, remove them immediately and read [how to find and use business emails legally](/blog/find-business-emails-legally).` },
        ],
      },
      {
        id: 'cold-email-mistakes',
        h2: 'Cold email mistakes to avoid',
        blocks: [
          { ul: [
            `Writing about yourself in the first paragraph instead of the recipient.`,
            `Attaching files or adding many links to a first message.`,
            `Sending from a brand-new domain at high volume.`,
            `Using one template for every industry. Build a separate list per niche with the [Custom Query tool](/custom-query).`,
          ] },
        ],
      },
    ],
    faqs: [
      { q: 'How long should a cold email be?', a: 'Aim for 50 to 120 words. Local business owners often read on their phone, so short paragraphs and one question work best.' },
      { q: 'How many follow-ups should I send?', a: 'Two follow-ups after the first email is a good balance. More than three touches starts to feel like spam.' },
      { q: 'Is cold emailing local businesses legal?', a: 'Rules vary by country. In the US, CAN-SPAM requires honest subject lines, your postal address and a working opt-out. Check local law, and see our legal guide below. This is not legal advice.' },
      { q: 'Where do I get a list of local business emails?', a: 'Generate one by industry and location with Scrappx, which collects emails and phone numbers when businesses list them publicly.' },
    ],
    industries: ['dentist-leads', 'law-firm-leads', 'accountant-leads', 'insurance-leads'],
  },

  {
    slug: 'find-shopify-store-leads',
    title: 'How to Find Shopify Store Leads (and Pitch Them) in 2026',
    metaTitle: 'How to Find Shopify Store Leads in 2026 (Guide)',
    metaDesc:
      'Find Shopify store owners by niche and country, collect contact details and pitch the right offer. A Shopify leads guide for agencies and app makers.',
    keywords:
      'Shopify leads, Shopify store leads, Shopify store owners list, ecommerce leads, Shopify agency leads, find Shopify stores, Shopify app leads',
    category: 'Shopify Leads',
    icon: 'cart',
    date: '2026-12-01',
    excerpt:
      'Who buys Shopify leads, how to find stores by niche and country, and which offers (apps, design, email, ads) get replies from ecommerce store owners.',
    intro:
      `Shopify stores are a perfect target if you sell services or apps to ecommerce brands: they are online, they spend on growth and their owners are easy to reach. The challenge is finding the right stores in the right niche. Here is how to build a Shopify lead list and approach it.`,
    sections: [
      {
        id: 'who-needs-shopify-leads',
        h2: 'Who needs Shopify store leads?',
        blocks: [
          { ul: [
            `Shopify development and design agencies.`,
            `Shopify app developers looking for early users.`,
            `Email and SMS marketing providers for ecommerce.`,
            `Dropshipping suppliers, fulfilment and shipping services.`,
            `Ecommerce SEO, ads and conversion specialists.`,
          ] },
        ],
      },
      {
        id: 'how-to-find-shopify-stores',
        h2: 'How to find Shopify stores by niche and country',
        blocks: [
          { ol: [
            { t: 'Choose a niche', d: `Fashion, jewelry, beauty, pet supplies, home decor and fitness gear each have different needs. Narrow niches convert better.` },
            { t: 'Pick a country', d: `Selling to one market lets you speak to local shipping, currency and seasonality.` },
            { t: 'Run the Shopify leads tool', d: `Use the [Shopify leads generator](/generate) to collect store names, websites and public contact details for your niche.` },
            { t: 'Export and review', d: `Download to Excel, remove weak rows and keep stores with an active catalog and a way to contact the owner.` },
          ] },
        ],
      },
      {
        id: 'shopify-store-offers-that-sell',
        h2: 'Offers Shopify store owners respond to',
        blocks: [
          { h3: 'Conversion and speed audits' },
          { p: `Point out one specific issue, such as a slow product page or a confusing checkout, and offer a short fix list.` },
          { h3: 'Email and SMS flows' },
          { p: `Abandoned-cart and welcome flows are easy to explain and easy to measure.` },
          { h3: 'Product photography and store redesign' },
          { p: `Stores with weak imagery or an outdated theme are good candidates. Reference a real product page in your message.` },
          { h3: 'Apps that solve one clear problem' },
          { p: `Reviews, upsells, shipping bars and loyalty tools sell best when you tie them to a visible gap in the store.` },
        ],
      },
      {
        id: 'shopify-outreach-tips',
        h2: 'Shopify outreach tips',
        blocks: [
          { ul: [
            `Mention a real product or collection from their store.`,
            `Lead with the result, not your tech stack.`,
            `Keep the first message to a few sentences and one question.`,
            `Follow our [cold email template](/blog/cold-email-local-businesses) and adapt it for ecommerce.`,
          ] },
          { note: `Run separate searches per niche so every message can speak to a specific kind of store.`, label: 'Pro tip' },
        ],
      },
    ],
    faqs: [
      { q: 'How do I find Shopify store owners?', a: 'Use a Shopify leads tool to search by niche and country. It returns store names, websites and public contact details that you can export to Excel.' },
      { q: 'Can I get emails of Shopify stores?', a: 'Emails are collected when the store lists them publicly, for example on a contact page. Some stores only publish a form or phone number.' },
      { q: 'Which niches work best for Shopify outreach?', a: 'It depends on what you sell. Fashion, beauty, jewelry, pet and home decor have many active stores, which makes list building easier.' },
      { q: 'Is the Shopify leads tool free?', a: 'A free signup is required to use the generator. Visit the Shopify leads page to get started.' },
    ],
    industries: ['photographer-leads', 'real-estate-leads', 'cleaning-leads', 'restaurant-leads'],
  },

  {
    slug: 'find-business-emails-legally',
    title: 'How to Find Business Emails Legally: Rules, Tools & Best Practices',
    metaTitle: 'Find Business Emails Legally: Rules & Best Practices',
    metaDesc:
      'Find business email addresses the right way. Learn what public contact data is, CAN-SPAM and GDPR basics, and best practices for cold outreach.',
    keywords:
      'find business email addresses, business email finder, scrape emails legally, CAN-SPAM, GDPR cold email, public business contact data, email compliance',
    category: 'Compliance',
    icon: 'shield',
    date: '2026-12-03',
    excerpt:
      'Where to find business emails, why publicly listed contact data matters, and the basics of CAN-SPAM and GDPR so your outreach stays respectful and compliant.',
    intro:
      `Every outreach campaign starts with an email address, and how you get and use it matters. This guide explains where business emails come from, what "publicly listed" means and the basic rules to follow. It is general information, not legal advice, so check the rules in the countries you contact.`,
    sections: [
      {
        id: 'where-to-find-business-emails',
        h2: 'Where to find business email addresses',
        blocks: [
          { ul: [
            `The business website: contact, about and footer pages.`,
            `Public business profiles and directories.`,
            `Industry associations and member lists that publish contact details.`,
            `Lead tools that collect contact details businesses have published themselves.`,
          ] },
          { p: `Scrappx only collects phone numbers and emails when they are publicly listed. See [how to build a local lead list](/blog/local-business-lead-list-by-zip-code) for the workflow.` },
        ],
      },
      {
        id: 'can-spam-basics',
        h2: 'CAN-SPAM basics (United States)',
        blocks: [
          { p: `In the US, commercial email must follow the CAN-SPAM Act. In short:` },
          { ul: [
            `Do not use false or misleading sender names or subject lines.`,
            `Identify the message as an advertisement where required.`,
            `Include your valid physical postal address.`,
            `Give a clear way to opt out, and honour opt-outs promptly.`,
          ] },
        ],
      },
      {
        id: 'gdpr-and-other-laws',
        h2: 'GDPR and other countries',
        blocks: [
          { p: `Outside the US the rules can be stricter. The EU and UK have data-protection and e-privacy laws, and Canada's anti-spam law (CASL) has its own consent requirements. Rules for emailing a named person at a company often differ from rules for a generic company address, so check local guidance before you send.` },
        ],
      },
      {
        id: 'email-outreach-best-practices',
        h2: 'Best practices for respectful outreach',
        blocks: [
          { ul: [
            `Only email people for a reason that is relevant to their business.`,
            `Keep a suppression list and never email opted-out contacts again.`,
            `Be transparent about who you are and why you are writing.`,
            `Send low volumes of personalised messages instead of large blasts.`,
          ] },
          { note: `Well-targeted outreach is also better marketing: fewer complaints, better deliverability and more replies. Start with our [cold email guide](/blog/cold-email-local-businesses).`, label: 'Good to know' },
        ],
      },
    ],
    faqs: [
      { q: 'Is it legal to scrape business emails?', a: 'Collecting contact details that businesses publish themselves is common, but how you use them is regulated. Follow the email laws of the countries you contact and the terms of any site you use. This is not legal advice.' },
      { q: 'Do I need consent to cold email a business?', a: 'It depends on the country. Some regions allow B2B cold email with an opt-out, others require prior consent. Check local rules first.' },
      { q: 'What must a cold email include in the US?', a: 'Accurate sender and subject information, your postal address and a working opt-out, as required by CAN-SPAM.' },
      { q: 'How do I find a business email address quickly?', a: 'Check the website contact page, or generate a list by industry and location with a lead tool that collects publicly listed emails.' },
    ],
    industries: ['law-firm-leads', 'accountant-leads', 'insurance-leads', 'clinic-leads'],
  },
  ...REGION_POSTS,
];

export const BLOG_CATEGORIES = ['All', ...Array.from(new Set(BLOG_POSTS.map((p) => p.category)))];

export const getPostUrl = (slug) => `/blog/${slug}`;
export const getPostBySlug = (slug) => BLOG_POSTS.find((p) => p.slug === slug);

export function getRelatedPosts(post, limit = 3) {
  return BLOG_POSTS.filter((p) => p.slug !== post.slug)
    .sort((a, b) => Number(b.category === post.category) - Number(a.category === post.category))
    .slice(0, limit);
}

// Turns "Use the [Custom Query tool](/custom-query) today" into
// [{text:'Use the '}, {text:'Custom Query tool', href:'/custom-query'}, ...]
// Shared by the React pages and by scripts/prerender.mjs.
export function parseInline(text) {
  const out = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[1], href: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

const stripLinks = (s) => String(s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

export function getReadTime(post) {
  const parts = [post.intro];
  post.sections.forEach((s) => {
    parts.push(s.h2);
    s.blocks.forEach((b) => {
      if (b.p) parts.push(b.p);
      if (b.h3) parts.push(b.h3);
      if (b.note) parts.push(b.note);
      if (b.quote) parts.push(b.quote);
      if (b.ul) parts.push(...b.ul);
      if (b.ol) b.ol.forEach((o) => parts.push(o.t, o.d));
    });
  });
  const words = stripLinks(parts.join(' ')).split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.round(words / 200));
}

export function formatPostDate(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

// SEO + copy for the /blog listing page (also used by scripts/prerender.mjs).
export const BLOG_META = {
  title: 'B2B Lead Generation Blog: Guides, Tips & Cold Email Ideas',
  description:
    'Practical B2B lead generation guides: how to find business leads, build local lead lists by ZIP code, write cold emails and find Shopify store leads.',
  keywords:
    'B2B lead generation blog, how to find B2B leads, local business leads, cold email tips, lead list by ZIP code, Shopify leads guide',
  heading: 'Scrappx Blog',
  intro:
    'Practical guides on finding business leads, building local lead lists by city or ZIP code, writing cold emails and turning contacts into customers.',
};