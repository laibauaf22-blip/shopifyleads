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
import { ANSWERS, ANSWERS_META, getAnswerUrl } from '../data/answers.js';
import './compare.css';

// /answers — hub page listing every Scrappx answer page.
export default function AnswersHubPage() {
  const site = getSiteUrl();
  const url = `${site}/answers`;

  useSeo({
    title: ANSWERS_META.title,
    description: ANSWERS_META.description,
    keywords: ANSWERS_META.keywords,
    canonical: url,
    image: `${site}/og-image.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', '@id': `${url}#page`, url, name: ANSWERS_META.heading, description: ANSWERS_META.description, isPartOf: { '@type': 'WebSite', url: site } },
        {
          '@type': 'ItemList',
          itemListElement: ANSWERS.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}${getAnswerUrl(a.slug)}`, name: a.question })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
            { '@type': 'ListItem', position: 2, name: 'Answers', item: url },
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
            <span>Answers</span>
          </nav>
          <div className="hero-eyebrow-pill"><span className="tag">ANSWERS</span> Questions people ask AI and search</div>
          <h1 className="cmp-h1">
            Scrappx <span className="cmp-accent">answers</span>
          </h1>
          <p className="cmp-hero-sub">{ANSWERS_META.intro}</p>
          <div className="cmp-cta-row">
            <Link to="/custom-query" className="btn btn-primary">Try Scrappx free</Link>
          </div>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap">
          <h2 className="cmp-h2 cmp-center">Pick a question</h2>
          <div className="cmp-grid cmp-grid-3">
            {ANSWERS.map((a, i) => (
              <Reveal key={a.slug} as="div" delay={(i % 3) * 0.05} y={16}>
                <Link to={getAnswerUrl(a.slug)} className="cmp-card cmp-card-link">
                  <span className="cmp-kicker">Answer</span>
                  <h3>{a.question}</h3>
                  <p>{a.answer}</p>
                  <span className="cmp-more-link">Read the answer &rarr;</span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <CtaBanner />
      <Footer />
    </motion.div>
  );
}