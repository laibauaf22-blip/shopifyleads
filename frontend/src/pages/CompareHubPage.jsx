import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import CtaBanner from '../components/CtaBanner.jsx';
import Reveal from '../components/Reveal.jsx';
import { pageMotionProps } from '../utils/pageTransition.js';
import useSeo from '../hooks/useSeo.js';
import { getSiteUrl } from '../data/industries.js';
import {
  COMPETITORS,
  COMPARE_META,
  SCRAPPX_PROFILE,
  getCompareUrl,
} from '../data/comparisons.js';
import './compare.css';

// /compare — hub page listing every comparison with one overview table.
export default function CompareHubPage() {
  const site = getSiteUrl();
  const url = `${site}/compare`;

  useSeo({
    title: COMPARE_META.title,
    description: COMPARE_META.description,
    keywords: COMPARE_META.keywords,
    canonical: url,
    image: `${site}/og-image.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', '@id': `${url}#page`, url, name: COMPARE_META.heading, description: COMPARE_META.description, isPartOf: { '@type': 'WebSite', url: site } },
        {
          '@type': 'ItemList',
          itemListElement: COMPETITORS.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}${getCompareUrl(c.slug)}`, name: `Scrappx vs ${c.short}` })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
            { '@type': 'ListItem', position: 2, name: 'Compare', item: url },
          ],
        },
      ],
    },
  });

  return (
    <motion.div className="page" {...pageMotionProps}>
      <Header />

      <section className="cmp-section cmp-hero">
        <div className="wrap">
          <nav className="cmp-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Compare</span>
          </nav>
          <div className="hero-eyebrow-pill"><span className="tag">COMPARE</span> Lead generation tools</div>
          <h1 className="cmp-h1">
            Scrappx vs <span className="cmp-accent">other lead generation tools</span>
          </h1>
          <p className="cmp-hero-sub">{COMPARE_META.intro}</p>
          <div className="cmp-cta-row">
            <Link to="/custom-query" className="btn btn-primary">Try Scrappx free</Link>
          </div>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap">
          <h2 className="cmp-h2 cmp-center">Pick a comparison</h2>
          <div className="cmp-grid cmp-grid-3">
            {COMPETITORS.map((c, i) => (
              <Reveal key={c.slug} as="div" delay={(i % 3) * 0.05} y={16}>
                <Link to={getCompareUrl(c.slug)} className="cmp-card cmp-card-link">
                  <span className="cmp-kicker">{c.category}</span>
                  <h3>Scrappx vs {c.short}</h3>
                  <p>{c.tagline}</p>
                  <span className="cmp-more-link">Read the comparison &rarr;</span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="cmp-section cmp-alt">
        <div className="wrap">
          <h2 className="cmp-h2 cmp-center">Lead tools at a glance</h2>
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <caption className="cmp-sr">Overview of Scrappx and popular lead generation tools</caption>
              <thead>
                <tr>
                  <th scope="col">Tool</th>
                  <th scope="col">Main focus</th>
                  <th scope="col">Location targeting</th>
                  <th scope="col">Pricing model</th>
                </tr>
              </thead>
              <tbody>
                <tr className="cmp-row-us">
                  <th scope="row">Scrappx</th>
                  <td>{SCRAPPX_PROFILE.focus}</td>
                  <td>{SCRAPPX_PROFILE.location}</td>
                  <td>{SCRAPPX_PROFILE.pricing}</td>
                </tr>
                {COMPETITORS.map((c) => (
                  <tr key={c.slug}>
                    <th scope="row"><Link to={getCompareUrl(c.slug)}>{c.name}</Link></th>
                    <td>{c.cells.focus}</td>
                    <td>{c.cells.location}</td>
                    <td>{c.cells.pricing}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap cmp-narrow">
          <h2 className="cmp-h2">How to choose a lead generation tool</h2>
          <p className="cmp-p">
            Start with who you sell to. If your buyers are named job titles at mid-size or large companies, a person-level
            B2B database is usually the right base. If your buyers are local businesses such as dentists, plumbers,
            restaurants or law firms, a location-first tool that builds lists by industry and ZIP code is faster and
            simpler.
          </p>
          <p className="cmp-p">
            Then check the data you actually need (website, phone, email, job title), how fresh it must be, whether you
            want outreach built in, and how you prefer to pay. Many teams combine tools: build a local list with Scrappx,
            export to Excel, and run outreach in the CRM or email platform they already use.
          </p>
          <p className="cmp-p">
            Ready to start? Open an industry page such as <Link to="/dentist-leads">dentist leads</Link>,{' '}
            <Link to="/plumber-leads">plumber leads</Link> or <Link to="/real-estate-leads">real estate agent leads</Link>,
            or read our guide on <Link to="/blog/how-to-find-b2b-leads">how to find B2B leads</Link>.
          </p>
        </div>
      </section>

      <CtaBanner />
      <Footer />
    </motion.div>
  );
}