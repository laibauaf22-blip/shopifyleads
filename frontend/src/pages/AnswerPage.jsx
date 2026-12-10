import React from 'react';
import { motion } from 'framer-motion';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import CtaBanner from '../components/CtaBanner.jsx';
import Reveal from '../components/Reveal.jsx';
import { pageMotionProps } from '../utils/pageTransition.js';
import useSeo from '../hooks/useSeo.js';
import { getSiteUrl } from '../data/industries.js';
import { ANSWERS, ANSWERS_UPDATED, getAnswer, getAnswerUrl } from '../data/answers.js';
import './compare.css';

// /answers/<slug> — one page per question. All copy comes from
// data/answers.js (shared with scripts/prerender.mjs so crawlers see the
// same text in the static HTML).
export default function AnswerPage() {
  const { slug } = useParams();
  const a = getAnswer(slug);
  const site = getSiteUrl();
  const url = `${site}${getAnswerUrl(slug || '')}`;

  useSeo(
    a
      ? {
          title: a.metaTitle,
          description: a.metaDesc,
          keywords: a.keywords,
          canonical: url,
          image: `${site}/og-image.png`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'WebPage',
                '@id': `${url}#webpage`,
                url,
                name: a.metaTitle,
                description: a.metaDesc,
                dateModified: ANSWERS_UPDATED,
                isPartOf: { '@type': 'WebSite', url: site },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
                  { '@type': 'ListItem', position: 2, name: 'Answers', item: `${site}/answers` },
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
          },
        }
      : { title: 'Answer not found | Scrappx', description: 'This answer page does not exist.' }
  );

  if (!a) {
    return (
      <div className="page">
        <Header />
        <section className="cmp-section cmp-hero">
          <div className="wrap">
            <h1 className="cmp-h1">Answer not found</h1>
            <p className="cmp-hero-sub">We could not find that page. Browse all Scrappx answers instead.</p>
            <div className="cmp-cta-row">
              <Link to="/answers" className="btn btn-primary">See all answers</Link>
            </div>
          </div>
        </section>
        <Footer />
      </div>
    );
  }

  const others = ANSWERS.filter((x) => x.slug !== a.slug);

  return (
    <motion.div className="page" {...pageMotionProps}>
      <Header />

      <section className="cmp-section cmp-hero">
        <div className="wrap">
          <nav className="cmp-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <Link to="/answers">Answers</Link>
            <span aria-hidden="true">/</span>
            <span>{a.short}</span>
          </nav>
          <div className="hero-eyebrow-pill"><span className="tag">ANSWER</span> Scrappx</div>
          <h1 className="cmp-h1">{a.question}</h1>
          <p className="cmp-hero-sub">{a.answer}</p>
          <div className="cmp-cta-row">
            <Link to="/custom-query" className="btn btn-primary">Try Scrappx free</Link>
            <Link to="/answers" className="btn btn-secondary">All answers</Link>
          </div>
          <p className="cmp-updated">Last reviewed {new Date(ANSWERS_UPDATED).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
        </div>
      </section>

      <section className="cmp-section">
        <div className="wrap cmp-narrow">
          {a.sections.map((s) => (
            <Reveal key={s.h} as="div" y={16}>
              <h2 className="cmp-h2">{s.h}</h2>
              {s.p.map((t) => <p key={t} className="cmp-p">{t}</p>)}
            </Reveal>
          ))}

          <h2 className="cmp-h2">Related pages</h2>
          <ul className="cmp-p">
            {a.links.map((l) => <li key={l.to}><Link to={l.to}>{l.label}</Link></li>)}
          </ul>
        </div>
      </section>

      <section className="cmp-section cmp-alt">
        <div className="wrap cmp-narrow">
          <h2 className="cmp-h2">Frequently asked questions</h2>
          {a.faqs.map((f) => (
            <div key={f.q}>
              <h3 className="cmp-h3">{f.q}</h3>
              <p className="cmp-p">{f.a}</p>
            </div>
          ))}
          <h2 className="cmp-h2">More answers</h2>
          <ul className="cmp-p">
            {others.map((x) => <li key={x.slug}><Link to={getAnswerUrl(x.slug)}>{x.question}</Link></li>)}
          </ul>
        </div>
      </section>

      <CtaBanner />
      <Footer />
    </motion.div>
  );
}