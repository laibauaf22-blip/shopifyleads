import React from 'react';
import { motion } from 'framer-motion';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header.jsx';
import SampleLeadsOffer from '../components/SampleLeadsOffer.jsx';
import Footer from '../components/Footer.jsx';
import CtaBanner from '../components/CtaBanner.jsx';
import Reveal from '../components/Reveal.jsx';
import { pageMotionProps } from '../utils/pageTransition.js';
import useSeo from '../hooks/useSeo.js';
import { getSiteUrl, INDUSTRIES } from '../data/industries.js';
import {
  COMPETITORS,
  COMPARE_ROWS,
  COMPARE_UPDATED,
  COMPARE_INDUSTRY_SLUGS,
  SCRAPPX_PROFILE,
  getCompetitor,
  getCompareFaqs,
  getCompareMetaTitle,
  getCompareTitle,
  getCompareUrl,
} from '../data/comparisons.js';
import NotFoundInline from './compareNotFound.jsx';
import './compare.css';

// /compare/<slug> — one page per competitor. All copy comes from
// data/comparisons.js (shared with scripts/prerender.mjs so Google sees the
// same text in the static HTML).
export default function ComparePage() {
  const { slug } = useParams();
  const c = getCompetitor(slug);
  const site = getSiteUrl();
  const url = `${site}${getCompareUrl(slug || '')}`;
  const faqs = c ? getCompareFaqs(c) : [];

  useSeo(
    c
      ? {
          title: getCompareMetaTitle(c),
          description: c.metaDesc,
          keywords: c.keywords,
          canonical: url,
          image: `${site}/og-image.png`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'WebPage',
                '@id': `${url}#webpage`,
                url,
                name: getCompareTitle(c),
                description: c.metaDesc,
                dateModified: COMPARE_UPDATED,
                isPartOf: { '@type': 'WebSite', url: site },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
                  { '@type': 'ListItem', position: 2, name: 'Compare', item: `${site}/compare` },
                  { '@type': 'ListItem', position: 3, name: `Scrappx vs ${c.short}`, item: url },
                ],
              },
              {
                '@type': 'FAQPage',
                mainEntity: faqs.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              },
            ],
          },
        }
      : { title: 'Comparison not found | Scrappx', description: 'This comparison page does not exist.' }
  );

  if (!c) return <NotFoundInline />;

  const related = c.related.map((s) => getCompetitor(s)).filter(Boolean);
  const industries = COMPARE_INDUSTRY_SLUGS.map((s) => INDUSTRIES.find((i) => i.slug === s)).filter(Boolean);
  const others = COMPETITORS.filter((x) => x.slug !== c.slug);

  return (
    <motion.div className="page" {...pageMotionProps}>
      <Header />

      <section className="cmp-section cmp-hero">
        <div className="wrap">
          <nav className="cmp-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <Link to="/compare">Compare</Link>
            <span aria-hidden="true">/</span>
            <span>Scrappx vs {c.short}</span>
          </nav>
          <div className="hero-eyebrow-pill"><span className="tag">COMPARE</span> {c.category}</div>
          <h1 className="cmp-h1">
            {c.name} alternative: <span className="cmp-accent">Scrappx vs {c.short}</span> for local business leads
          </h1>
          <p className="cmp-hero-sub">{c.tagline}</p>
          <div className="cmp-cta-row">
            <Link to="/custom-query" className="btn btn-primary">Try Scrappx free</Link>
            <Link to="/compare" className="btn btn-secondary">See all comparisons</Link>
          </div>
          <p className="cmp-updated">Last reviewed {new Date(COMPARE_UPDATED).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap cmp-narrow">
          <Reveal as="div" y={16}>
            <h2 className="cmp-h2">Scrappx vs {c.name} in short</h2>
            <p className="cmp-p">{c.summary} <strong>Best for:</strong> {c.bestFor}</p>
            <p className="cmp-p">
              Scrappx is a lead generation tool for local businesses. Choose an industry, then a country, town or up to 50
              ZIP codes, and it collects business names, websites, phone numbers and emails when publicly listed, ready
              to export to Excel.
            </p>
          </Reveal>

          <div className="cmp-verdict">
            <div className="cmp-verdict-card cmp-verdict-us">
              <h3>Choose Scrappx if</h3>
              <ul>{c.chooseScrappx.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div className="cmp-verdict-card">
              <h3>Choose {c.short} if</h3>
              <ul>{c.chooseThem.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          </div>
        </div>
      </section>

      <section className="cmp-section cmp-alt">
        <div className="wrap">
          <h2 className="cmp-h2 cmp-center">Feature comparison: Scrappx vs {c.name}</h2>
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <caption className="cmp-sr">Side-by-side comparison of Scrappx and {c.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col" className="cmp-col-us">Scrappx</th>
                  <th scope="col">{c.name}</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((r) => (
                  <tr key={r.key}>
                    <th scope="row">{r.label}</th>
                    <td className="cmp-col-us">{SCRAPPX_PROFILE[r.key]}</td>
                    <td>{c.cells[r.key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap">
          <h2 className="cmp-h2 cmp-center">Why teams pick Scrappx over {c.name} for local leads</h2>
          <div className="cmp-grid">
            {c.scrappxWins.map((w, i) => (
              <Reveal key={w.t} as="div" className="cmp-card" delay={i * 0.05} y={16}>
                <span className="cmp-num">{i + 1}</span>
                <h3>{w.t}</h3>
                <p>{w.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="cmp-section cmp-alt">
        <div className="wrap">
          <h2 className="cmp-h2 cmp-center">Where {c.name} is stronger</h2>
          <p className="cmp-p cmp-center cmp-narrow-center">
            No single tool fits every team. Here is where {c.name} may be the better choice.
          </p>
          <div className="cmp-grid">
            {c.theyWin.map((w) => (
              <div key={w.t} className="cmp-card cmp-card-plain">
                <h3>{w.t}</h3>
                <p>{w.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap cmp-narrow">
          <h2 className="cmp-h2">Build local lead lists with Scrappx</h2>
          <p className="cmp-p">
            Start from a ready-made industry page with the search keyword already filled in, or type your own custom
            query. Popular lists include:
          </p>
          <ul className="cmp-chips">
            {industries.map((i) => (
              <li key={i.slug}><Link to={`/${i.slug}`}>{i.name} leads</Link></li>
            ))}
            <li><Link to="/generate">Shopify store leads</Link></li>
            <li><Link to="/custom-query">Custom query</Link></li>
          </ul>
          <p className="cmp-p">
            Learn the process in our guides on <Link to="/blog/how-to-find-b2b-leads">how to find B2B leads</Link> and{' '}
            <Link to="/blog/local-business-lead-list-by-zip-code">building a local business lead list by ZIP code</Link>.
          </p>
        </div>
      </section>

      <section className="cmp-section cmp-alt">
        <div className="wrap cmp-narrow">
          <h2 className="cmp-h2">Scrappx vs {c.name}: frequently asked questions</h2>
          <div className="cmp-faq">
            {faqs.map((f) => (
              <details key={f.q} className="cmp-faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap">
          {related.length > 0 && (
            <>
              <h2 className="cmp-h3 cmp-center">Related comparisons</h2>
              <div className="cmp-grid cmp-grid-3">
                {related.map((r) => (
                  <Link key={r.slug} to={getCompareUrl(r.slug)} className="cmp-card cmp-card-link">
                    <h3>Scrappx vs {r.short}</h3>
                    <p>{r.tagline}</p>
                  </Link>
                ))}
              </div>
            </>
          )}
          <nav className="cmp-more" aria-label="All comparisons">
            <h3>More Scrappx comparisons</h3>
            <ul>
              {others.map((o) => (
                <li key={o.slug}><Link to={getCompareUrl(o.slug)}>Scrappx vs {o.short}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      <SampleLeadsOffer />
      <CtaBanner />
      <Footer />
    </motion.div>
  );
}