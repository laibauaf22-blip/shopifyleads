// scripts/prerender.mjs — runs automatically after `vite build` (see the
// "build" script in package.json).
//
// What it does (no browser / Chrome needed, so it works on Heroku):
//   1. Reads dist/index.html (the Vite build output) as a template.
//   2. For every industry in src/data/industries.js writes dist/<slug>.html
//      with its own <title>, meta description, canonical, Open Graph tags,
//      JSON-LD (WebPage + Breadcrumb + FAQ) and real HTML content inside
//      #root (h1, intro, buyers, FAQs, links to the other industries).
//   3. Adds canonical + JSON-LD + an industries link list to dist/index.html.
//   4. Writes dist/sitemap.xml and dist/robots.txt with your real domain.
//
// Google and social crawlers therefore get full content without running
// JavaScript. When React loads it replaces #root and takes over as before.
// The backend serves dist/<slug>.html for /<slug> (see backend/src/index.js).
//
// The domain comes from VITE_SITE_URL (Heroku config var or frontend/.env).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dist = path.join(root, 'dist');

function readEnvFile(file) {
  try {
    const line = fs
      .readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .find((l) => l.trim().startsWith('VITE_SITE_URL='));
    return line ? line.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '') : '';
  } catch {
    return '';
  }
}

const SITE = (
  process.env.VITE_SITE_URL ||
  readEnvFile(path.join(root, '.env.production')) ||
  readEnvFile(path.join(root, '.env')) ||
  'https://www.blogmads.com'
).replace(/\/+$/, '');

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('[prerender] dist/index.html not found. Run `vite build` first.');
  process.exit(1);
}

const { INDUSTRIES, getIndustryFaqs } = await import(
  pathToFileURL(path.join(root, 'src/data/industries.js')).href
);
const { getIndustryGuide } = await import(
  pathToFileURL(path.join(root, 'src/data/industryGuides.js')).href
);

const { HOME_META, HOME_SEO_SECTIONS, HOME_FAQS } = await import(
  pathToFileURL(path.join(root, 'src/data/homeSeo.js')).href
);

const { BLOG_POSTS, BLOG_META, getReadTime, formatPostDate, parseInline } = await import(
  pathToFileURL(path.join(root, 'src/data/blogPosts.js')).href
);

const {
  COMPETITORS, COMPARE_META, COMPARE_ROWS, COMPARE_DISCLAIMER, COMPARE_UPDATED,
  COMPARE_INDUSTRY_SLUGS, SCRAPPX_PROFILE, getCompareFaqs, getCompareMetaTitle, getCompareTitle,
} = await import(pathToFileURL(path.join(root, 'src/data/comparisons.js')).href);

const { AI_FACTS, softwareJsonLd } = await import(
  pathToFileURL(path.join(root, 'src/data/aiFacts.js')).href
);

const { ANSWERS, ANSWERS_META, ANSWERS_UPDATED } = await import(
  pathToFileURL(path.join(root, 'src/data/answers.js')).href
);

const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const BRAND = 'Scrappx';

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const jsonScript = (obj) =>
  `<script type="application/ld+json" data-prerender>${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

function setTitle(html, title) {
  return html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
}

function setDescription(html, desc) {
  const tag = `<meta name="description" content="${esc(desc)}" />`;
  return /<meta name="description"[^>]*>/.test(html)
    ? html.replace(/<meta name="description"[^>]*>/, tag)
    : html.replace('</head>', `    ${tag}\n  </head>`);
}

function headExtras({ title, desc, url, jsonLd, type = 'website' }) {
  const ogImage = SITE ? `${SITE}/og-image.png` : '';
  const lines = [];
  if (url) {
    lines.push(`<link rel="canonical" href="${esc(url)}" />`);
    lines.push(`<meta property="og:url" content="${esc(url)}" />`);
  }
  lines.push(`<meta property="og:type" content="${type}" />`);
  lines.push(`<meta property="og:site_name" content="${BRAND}" />`);
  lines.push(`<meta property="og:title" content="${esc(title)}" />`);
  lines.push(`<meta property="og:description" content="${esc(desc)}" />`);
  if (ogImage) {
    lines.push(`<meta property="og:image" content="${esc(ogImage)}" />`);
    lines.push(`<meta name="twitter:image" content="${esc(ogImage)}" />`);
  }
  lines.push(`<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}" />`);
  lines.push(`<meta name="twitter:title" content="${esc(title)}" />`);
  lines.push(`<meta name="twitter:description" content="${esc(desc)}" />`);
  if (jsonLd) lines.push(jsonScript(jsonLd));
  return lines.map((l) => `    ${l}`).join('\n') + '\n  ';
}

const WRAP_STYLE =
  'max-width:860px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,sans-serif;line-height:1.7;color:#1b1240';

const industryLinks = (exceptSlug) =>
  INDUSTRIES.filter((i) => i.slug !== exceptSlug)
    .map((i) => `<li><a href="/${i.slug}">${esc(i.name)} leads</a></li>`)
    .join('');

function industryBody(ind) {
  const faqs = getIndustryFaqs(ind);
  const guide = getIndustryGuide(ind);
  const guideHtml = guide
    ? `<h2>${esc(guide.heading)}</h2>
${guide.paras.map((x) => `<p>${esc(x)}</p>`).join('\n')}
<h2>How to use ${esc(ind.singular)} leads</h2>
${guide.uses.map((u) => `<h3>${esc(u.t)}</h3>\n<p>${esc(u.d)}</p>`).join('\n')}
<h2>Outreach tips for ${esc(ind.name.toLowerCase())}</h2>
<ul>${guide.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
    : '';
  return `<main style="${WRAP_STYLE}">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>${esc(ind.name)} lead list</span></nav>
<h1>${esc(ind.name)} Lead List: Phone &amp; Email by City or ZIP</h1>
<p>${esc(ind.tagline)}</p>
${ind.intro.map((p) => `<p>${esc(p)}</p>`).join('\n')}
<h2>What you get in every export</h2>
<ul><li>Business name and website URL</li><li>Phone number when publicly listed</li><li>Email address when publicly listed</li><li>Location-scoped results by country, town or ZIP</li><li>One-click Excel download</li></ul>
<h2>Who uses ${esc(ind.singular)} leads?</h2>
<h3>Typical buyers</h3>
<ul>${ind.buyers.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
<h3>What they sell to ${esc(ind.name.toLowerCase())}</h3>
<ul>${ind.offers.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
<h2>About the ${esc(ind.singular)} market</h2>
<p>${esc(ind.about)}</p>
${guideHtml}
<h2>${esc(ind.name)} leads: frequently asked questions</h2>
${faqs.map((f) => `<h3>${esc(f.q)}</h3>\n<p>${esc(f.a)}</p>`).join('\n')}
<h2>More lead lists</h2>
<ul>${industryLinks(ind.slug)}</ul>
</main>`;
}

function industryJsonLd(ind, url) {
  const title = ind.metaTitle;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: title,
        description: ind.metaDesc,
        isPartOf: { '@type': 'WebSite', url: SITE },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: `${ind.name} Lead List`, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: getIndustryFaqs(ind).map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };
}

function inject(html, { title, desc, url, jsonLd, body, type }) {
  let out = setDescription(setTitle(html, title), desc);
  out = out.replace('</head>', headExtras({ title, desc, url, jsonLd, type }) + '</head>');
  out = out.replace('<div id="root"></div>', `<div id="root">${body}</div>`);
  return out;
}

if (!SITE) {
  console.warn(
    '[prerender] VITE_SITE_URL is not set: pages are prerendered WITHOUT canonical URLs, ' +
      'JSON-LD and sitemap. Set it (Heroku: heroku config:set VITE_SITE_URL=https://yourdomain.com) and rebuild.'
  );
}

// --- one HTML file per industry: dist/<slug>.html ---
for (const ind of INDUSTRIES) {
  const url = SITE ? `${SITE}/${ind.slug}` : '';
  const html = inject(template, {
    title: ind.metaTitle,
    desc: ind.metaDesc,
    url,
    jsonLd: SITE ? industryJsonLd(ind, url) : null,
    body: industryBody(ind),
  });
  fs.writeFileSync(path.join(dist, `${ind.slug}.html`), html);
}

// --- homepage: keep the React app, add canonical, JSON-LD and crawlable links ---
const homeTitle = HOME_META.title;
const homeDesc = HOME_META.description;
const homeSections = HOME_SEO_SECTIONS.map(
  (sec) =>
    `<h2>${esc(sec.heading)}</h2>\n` +
    (sec.intro ? `<p>${esc(sec.intro)}</p>\n` : '') +
    (sec.items
      ? `<ul>${sec.items.map((x) => `<li><strong>${esc(x.t)}</strong>: ${esc(x.d)}</li>`).join('')}</ul>\n`
      : '') +
    (sec.note ? `<p>${esc(sec.note)}</p>` : '')
).join('\n');
const homeBody = `<main style="${WRAP_STYLE}">
<h1>${BRAND}: B2B lead lists with phone &amp; email by city or ZIP</h1>
<p>${esc(homeDesc)}</p>
${homeSections}
<h2>Lead lists by industry</h2>
<ul>${INDUSTRIES.map((i) => `<li><a href="/${i.slug}">${esc(i.name)} leads</a></li>`).join('')}</ul>
<h2>Scrappx compared with other lead tools</h2>
<ul>${COMPETITORS.map((c) => `<li><a href="/compare/${c.slug}">Scrappx vs ${esc(c.short)}</a></li>`).join('')}<li><a href="/compare">Compare all lead generation tools</a></li></ul>
<h2>Questions people ask about Scrappx</h2>
<ul>${ANSWERS.map((a) => `<li><a href="/answers/${a.slug}">${esc(a.question)}</a></li>`).join('')}<li><a href="/answers">All Scrappx answers</a></li></ul>
<h2>Frequently asked questions</h2>
${HOME_FAQS.map((f) => `<h3>${esc(f.q)}</h3>\n<p>${esc(f.a)}</p>`).join('\n')}
</main>`;
const homeHtml = inject(template, {
  title: homeTitle,
  desc: homeDesc,
  url: SITE ? `${SITE}/` : '',
  jsonLd: SITE
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebSite', '@id': `${SITE}/#website`, name: BRAND, url: `${SITE}/`, description: homeDesc },
          { '@type': 'Organization', '@id': `${SITE}/#organization`, name: BRAND, url: `${SITE}/`, logo: `${SITE}/favicon.png` },
          softwareJsonLd(SITE),
          {
            '@type': 'FAQPage',
            mainEntity: HOME_FAQS.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          },
        ],
      }
    : null,
  body: homeBody,
});
fs.writeFileSync(path.join(dist, 'index.html'), homeHtml);

// --- blog: dist/blog/index.html + dist/blog/<slug>.html ---
const inlineHtml = (text) =>
  parseInline(text)
    .map((s) => (s.href ? `<a href="${esc(s.href)}">${esc(s.text)}</a>` : esc(s.text)))
    .join('');

function blockHtml(b) {
  if (b.p) return `<p>${inlineHtml(b.p)}</p>`;
  if (b.h3) return `<h3>${esc(b.h3)}</h3>`;
  if (b.ul) return `<ul>${b.ul.map((x) => `<li>${inlineHtml(x)}</li>`).join('')}</ul>`;
  if (b.ol) return `<ol>${b.ol.map((x) => `<li><strong>${esc(x.t)}</strong>: ${inlineHtml(x.d)}</li>`).join('')}</ol>`;
  if (b.note) return `<p><strong>${esc(b.label || 'Pro tip')}:</strong> ${inlineHtml(b.note)}</p>`;
  if (b.quote) return `<blockquote><p>${esc(b.quote).replace(/\n/g, '<br />')}</p></blockquote>`;
  return '';
}

function blogPostBody(post) {
  const related = BLOG_POSTS.filter((p) => p.slug !== post.slug);
  const industries = (post.industries || [])
    .map((s) => INDUSTRIES.find((i) => i.slug === s))
    .filter(Boolean);
  return `<main style="${WRAP_STYLE}">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog">Blog</a> / <span>${esc(post.category)}</span></nav>
<article>
<h1>${esc(post.title)}</h1>
<p><time datetime="${post.date}">${esc(formatPostDate(post.date))}</time> &middot; ${getReadTime(post)} min read</p>
<p>${inlineHtml(post.intro)}</p>
${post.sections.map((s) => `<section id="${esc(s.id)}">\n<h2>${esc(s.h2)}</h2>\n${s.blocks.map(blockHtml).join('\n')}\n</section>`).join('\n')}
<section id="faq">
<h2>Frequently asked questions</h2>
${post.faqs.map((f) => `<h3>${esc(f.q)}</h3>\n<p>${esc(f.a)}</p>`).join('\n')}
</section>
</article>
${industries.length ? `<h2>Related lead lists</h2>\n<ul>${industries.map((i) => `<li><a href="/${i.slug}">${esc(i.name)} leads</a></li>`).join('')}</ul>` : ''}
<h2>More guides</h2>
<ul>${related.map((p) => `<li><a href="/blog/${p.slug}">${esc(p.title)}</a></li>`).join('')}</ul>
</main>`;
}

function blogPostJsonLd(post, url) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        mainEntityOfPage: url,
        headline: post.title,
        description: post.metaDesc,
        keywords: post.keywords,
        datePublished: post.date,
        dateModified: post.updated || post.date,
        image: `${SITE}/og-image.png`,
        author: { '@type': 'Organization', name: BRAND },
        publisher: { '@type': 'Organization', name: BRAND, logo: { '@type': 'ImageObject', url: `${SITE}/favicon.png` } },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: post.faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };
}

fs.mkdirSync(path.join(dist, 'blog'), { recursive: true });

const blogUrl = SITE ? `${SITE}/blog` : '';
fs.writeFileSync(
  path.join(dist, 'blog', 'index.html'),
  inject(template, {
    title: BLOG_META.title,
    desc: BLOG_META.description,
    url: blogUrl,
    jsonLd: SITE
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'Blog', '@id': `${blogUrl}#blog`, url: blogUrl, name: BLOG_META.heading, description: BLOG_META.description },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
                { '@type': 'ListItem', position: 2, name: 'Blog', item: blogUrl },
              ],
            },
          ],
        }
      : null,
    body: `<main style="${WRAP_STYLE}">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Blog</span></nav>
<h1>B2B lead generation guides &amp; tips</h1>
<p>${esc(BLOG_META.intro)}</p>
${BLOG_POSTS.map(
  (p) =>
    `<article>\n<h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2>\n<p>${esc(p.excerpt)}</p>\n</article>`
).join('\n')}
</main>`,
  })
);

for (const post of BLOG_POSTS) {
  const url = SITE ? `${SITE}/blog/${post.slug}` : '';
  fs.writeFileSync(
    path.join(dist, 'blog', `${post.slug}.html`),
    inject(template, {
      title: post.metaTitle,
      desc: post.metaDesc,
      url,
      type: 'article',
      jsonLd: SITE ? blogPostJsonLd(post, url) : null,
      body: blogPostBody(post),
    })
  );
}

// --- comparison pages: dist/compare/index.html + dist/compare/<slug>.html ---
const compareLinks = (exceptSlug) =>
  COMPETITORS.filter((c) => c.slug !== exceptSlug)
    .map((c) => `<li><a href="/compare/${c.slug}">Scrappx vs ${esc(c.short)}</a></li>`)
    .join('');

function compareTable(c) {
  return `<table>
<caption>Scrappx vs ${esc(c.name)}</caption>
<thead><tr><th>Feature</th><th>Scrappx</th><th>${esc(c.name)}</th></tr></thead>
<tbody>${COMPARE_ROWS.map((r) => `<tr><th>${esc(r.label)}</th><td>${esc(SCRAPPX_PROFILE[r.key])}</td><td>${esc(c.cells[r.key])}</td></tr>`).join('')}</tbody>
</table>`;
}

function compareBody(c) {
  const faqs = getCompareFaqs(c);
  const industries = COMPARE_INDUSTRY_SLUGS.map((s) => INDUSTRIES.find((i) => i.slug === s)).filter(Boolean);
  return `<main style="${WRAP_STYLE}">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/compare">Compare</a> / <span>Scrappx vs ${esc(c.short)}</span></nav>
<h1>${esc(c.name)} alternative: Scrappx vs ${esc(c.short)} for local business leads</h1>
<p>${esc(c.tagline)}</p>
<h2>Scrappx vs ${esc(c.name)} in short</h2>
<p>${esc(c.summary)} <strong>Best for:</strong> ${esc(c.bestFor)}</p>
<p>Scrappx is a lead generation tool for local businesses. Choose an industry, then a country, town or up to 50 ZIP codes, and it collects business names, websites, phone numbers and emails when publicly listed, ready to export to Excel.</p>
<h3>Choose Scrappx if</h3>
<ul>${c.chooseScrappx.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<h3>Choose ${esc(c.short)} if</h3>
<ul>${c.chooseThem.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<h2>Feature comparison: Scrappx vs ${esc(c.name)}</h2>
${compareTable(c)}
<h2>Why teams pick Scrappx over ${esc(c.name)} for local leads</h2>
${c.scrappxWins.map((w) => `<h3>${esc(w.t)}</h3>\n<p>${esc(w.d)}</p>`).join('\n')}
<h2>Where ${esc(c.name)} is stronger</h2>
${c.theyWin.map((w) => `<h3>${esc(w.t)}</h3>\n<p>${esc(w.d)}</p>`).join('\n')}
<h2>Build local lead lists with Scrappx</h2>
<ul>${industries.map((i) => `<li><a href="/${i.slug}">${esc(i.name)} leads</a></li>`).join('')}<li><a href="/generate">Shopify store leads</a></li><li><a href="/custom-query">Custom query</a></li></ul>
<p>Learn the process in our guides on <a href="/blog/how-to-find-b2b-leads">how to find B2B leads</a> and <a href="/blog/local-business-lead-list-by-zip-code">building a local business lead list by ZIP code</a>.</p>
<h2>Scrappx vs ${esc(c.name)}: frequently asked questions</h2>
${faqs.map((f) => `<h3>${esc(f.q)}</h3>\n<p>${esc(f.a)}</p>`).join('\n')}
<h2>More Scrappx comparisons</h2>
<ul>${compareLinks(c.slug)}</ul>
</main>`;
}

function compareJsonLd(c, url) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: getCompareTitle(c),
        description: c.metaDesc,
        dateModified: COMPARE_UPDATED,
        isPartOf: { '@type': 'WebSite', url: SITE },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Compare', item: `${SITE}/compare` },
          { '@type': 'ListItem', position: 3, name: `Scrappx vs ${c.short}`, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: getCompareFaqs(c).map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };
}

fs.mkdirSync(path.join(dist, 'compare'), { recursive: true });

const compareHubUrl = SITE ? `${SITE}/compare` : '';
fs.writeFileSync(
  path.join(dist, 'compare', 'index.html'),
  inject(template, {
    title: COMPARE_META.title,
    desc: COMPARE_META.description,
    url: compareHubUrl,
    jsonLd: SITE
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'CollectionPage', '@id': `${compareHubUrl}#page`, url: compareHubUrl, name: COMPARE_META.heading, description: COMPARE_META.description, isPartOf: { '@type': 'WebSite', url: SITE } },
            {
              '@type': 'ItemList',
              itemListElement: COMPETITORS.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/compare/${c.slug}`, name: `Scrappx vs ${c.short}` })),
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
                { '@type': 'ListItem', position: 2, name: 'Compare', item: compareHubUrl },
              ],
            },
          ],
        }
      : null,
    body: `<main style="${WRAP_STYLE}">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Compare</span></nav>
<h1>${esc(COMPARE_META.heading)}</h1>
<p>${esc(COMPARE_META.intro)}</p>
<h2>Pick a comparison</h2>
${COMPETITORS.map((c) => `<article>\n<h3><a href="/compare/${c.slug}">Scrappx vs ${esc(c.short)}</a></h3>\n<p>${esc(c.tagline)}</p>\n</article>`).join('\n')}
<h2>Lead tools at a glance</h2>
<table>
<thead><tr><th>Tool</th><th>Main focus</th><th>Location targeting</th><th>Pricing model</th></tr></thead>
<tbody>
<tr><th>Scrappx</th><td>${esc(SCRAPPX_PROFILE.focus)}</td><td>${esc(SCRAPPX_PROFILE.location)}</td><td>${esc(SCRAPPX_PROFILE.pricing)}</td></tr>
${COMPETITORS.map((c) => `<tr><th><a href="/compare/${c.slug}">${esc(c.name)}</a></th><td>${esc(c.cells.focus)}</td><td>${esc(c.cells.location)}</td><td>${esc(c.cells.pricing)}</td></tr>`).join('\n')}
</tbody>
</table>
</main>`,
  })
);

for (const c of COMPETITORS) {
  const url = SITE ? `${SITE}/compare/${c.slug}` : '';
  fs.writeFileSync(
    path.join(dist, 'compare', `${c.slug}.html`),
    inject(template, {
      title: getCompareMetaTitle(c),
      desc: c.metaDesc,
      url,
      jsonLd: SITE ? compareJsonLd(c, url) : null,
      body: compareBody(c),
    })
  );
}

// --- answers pages: dist/answers/index.html + dist/answers/<slug>.html ---
const answerLinks = (exceptSlug) =>
  ANSWERS.filter((a) => a.slug !== exceptSlug)
    .map((a) => `<li><a href="/answers/${a.slug}">${esc(a.question)}</a></li>`)
    .join('');

function answerBody(a) {
  return `<main style="${WRAP_STYLE}">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/answers">Answers</a> / <span>${esc(a.short)}</span></nav>
<h1>${esc(a.question)}</h1>
<p>${esc(a.answer)}</p>
${a.sections.map((s) => `<h2>${esc(s.h)}</h2>\n${s.p.map((t) => `<p>${esc(t)}</p>`).join('\n')}`).join('\n')}
<h2>Related pages</h2>
<ul>${a.links.map((l) => `<li><a href="${l.to}">${esc(l.label)}</a></li>`).join('')}</ul>
<h2>Frequently asked questions</h2>
${a.faqs.map((f) => `<h3>${esc(f.q)}</h3>\n<p>${esc(f.a)}</p>`).join('\n')}
<h2>More answers</h2>
<ul>${answerLinks(a.slug)}</ul>
</main>`;
}

function answerJsonLd(a, url) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: a.metaTitle, description: a.metaDesc, dateModified: ANSWERS_UPDATED, isPartOf: { '@type': 'WebSite', url: SITE } },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Answers', item: `${SITE}/answers` },
          { '@type': 'ListItem', position: 3, name: a.short, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: [{ q: a.question, a: a.answer }, ...a.faqs].map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };
}

fs.mkdirSync(path.join(dist, 'answers'), { recursive: true });

const answersHubUrl = SITE ? `${SITE}/answers` : '';
fs.writeFileSync(
  path.join(dist, 'answers', 'index.html'),
  inject(template, {
    title: ANSWERS_META.title,
    desc: ANSWERS_META.description,
    url: answersHubUrl,
    jsonLd: SITE
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'CollectionPage', '@id': `${answersHubUrl}#page`, url: answersHubUrl, name: ANSWERS_META.heading, description: ANSWERS_META.description, isPartOf: { '@type': 'WebSite', url: SITE } },
            { '@type': 'ItemList', itemListElement: ANSWERS.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/answers/${a.slug}`, name: a.question })) },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
                { '@type': 'ListItem', position: 2, name: 'Answers', item: answersHubUrl },
              ],
            },
          ],
        }
      : null,
    body: `<main style="${WRAP_STYLE}">
<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Answers</span></nav>
<h1>Scrappx answers</h1>
<p>${esc(ANSWERS_META.intro)}</p>
${ANSWERS.map((a) => `<article>\n<h2><a href="/answers/${a.slug}">${esc(a.question)}</a></h2>\n<p>${esc(a.answer)}</p>\n</article>`).join('\n')}
</main>`,
  })
);

for (const a of ANSWERS) {
  const url = SITE ? `${SITE}/answers/${a.slug}` : '';
  fs.writeFileSync(
    path.join(dist, 'answers', `${a.slug}.html`),
    inject(template, {
      title: a.metaTitle,
      desc: a.metaDesc,
      url,
      jsonLd: SITE ? answerJsonLd(a, url) : null,
      body: answerBody(a),
    })
  );
}

// --- sitemap.xml + robots.txt with the real domain ---
if (SITE) {
  const urls = [
    `${SITE}/`,
    ...INDUSTRIES.map((i) => `${SITE}/${i.slug}`),
    `${SITE}/blog`,
    ...BLOG_POSTS.map((p) => `${SITE}/blog/${p.slug}`),
    `${SITE}/compare`,
    ...COMPETITORS.map((c) => `${SITE}/compare/${c.slug}`),
    `${SITE}/answers`,
    ...ANSWERS.map((a) => `${SITE}/answers/${a.slug}`),
  ];
  const today = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    path.join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') +
      `\n</urlset>\n`
  );
  // robots.txt: search + AI crawlers are explicitly welcome on public pages.
  const disallow = 'Disallow: /admin\nDisallow: /login\nDisallow: /api/';
  const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'Googlebot'];
  fs.writeFileSync(
    path.join(dist, 'robots.txt'),
    `User-agent: *\nAllow: /\n${disallow}\n\n` +
      AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /\n${disallow}\n`).join('\n') +
      `\nSitemap: ${SITE}/sitemap.xml\n`
  );

  // llms.txt: a plain-text summary for AI assistants (llmstxt.org format).
  const llms = [
    `# ${BRAND}`,
    '',
    `> ${HOME_META.description}`,
    '',
    '## About',
    ...AI_FACTS.map((f) => `- **${f.q}** ${f.a}`),
    '',
    '## Lead lists by industry',
    ...INDUSTRIES.map((i) => `- [${i.name} leads](${SITE}/${i.slug}): ${i.tagline}`),
    '',
    '## Compare Scrappx with other tools',
    `- [All comparisons](${SITE}/compare)`,
    ...COMPETITORS.map((c) => `- [Scrappx vs ${c.short}](${SITE}/compare/${c.slug}): ${c.tagline}`),
    '',
    '## Answers to common questions',
    `- [All answers](${SITE}/answers)`,
    ...ANSWERS.map((a) => `- [${a.question}](${SITE}/answers/${a.slug}): ${a.answer}`),
    '',
    '## Guides',
    `- [Blog](${SITE}/blog)`,
    ...BLOG_POSTS.map((p) => `- [${p.title}](${SITE}/blog/${p.slug}): ${p.excerpt}`),
    '',
    '## Tools',
    `- [Custom query](${SITE}/custom-query): Search any local business type by country, town or ZIP code.`,
    `- [Shopify leads](${SITE}/generate): Find Shopify stores by niche and country.`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dist, 'llms.txt'), llms);
}

console.log(`[prerender] done: ${INDUSTRIES.length} industry pages + ${BLOG_POSTS.length} blog posts + ${COMPETITORS.length + 1} compare pages + ${ANSWERS.length + 1} answers pages + homepage${SITE ? ` for ${SITE}` : ' (no site URL)'}`);