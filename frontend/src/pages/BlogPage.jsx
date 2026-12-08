import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import CtaBanner from '../components/CtaBanner.jsx';
import Reveal from '../components/Reveal.jsx';
import BlogCard, { BlogIcon, BlogMeta } from '../components/BlogCard.jsx';
import StarOrbit from '../components/StarOrbit.jsx';
import { pageMotionProps } from '../utils/pageTransition.js';
import useSeo from '../hooks/useSeo.js';
import { getSiteUrl } from '../data/industries.js';
import { BLOG_POSTS, BLOG_CATEGORIES, BLOG_META, getPostUrl } from '../data/blogPosts.js';
import './blog.css';

// /blog — listing page. Copy comes from data/blogPosts.js (shared with
// scripts/prerender.mjs so Google sees the same text in the static HTML).
export default function BlogPage() {
  const site = getSiteUrl();
  const url = `${site}/blog`;
  const [category, setCategory] = useState('All');

  useSeo({
    title: BLOG_META.title,
    description: BLOG_META.description,
    keywords: BLOG_META.keywords,
    canonical: url,
    image: `${site}/og-image.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Blog', '@id': `${url}#blog`, url, name: BLOG_META.heading, description: BLOG_META.description, publisher: { '@type': 'Organization', name: 'Scrappx', url: `${site}/` } },
        {
          '@type': 'ItemList',
          itemListElement: BLOG_POSTS.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${site}${getPostUrl(p.slug)}`, name: p.title })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: url },
          ],
        },
      ],
    },
  });

  const [featured, ...rest] = BLOG_POSTS;
  const filtered = category === 'All' ? rest : BLOG_POSTS.filter((p) => p.category === category);
  const showFeatured = category === 'All';

  return (
    <motion.div className="page" {...pageMotionProps}>
      <Header />

      <section className="blog-hero blog-section">
        <div className="wrap">
          <nav className="blog-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Blog</span>
          </nav>
          <div className="hero-eyebrow-pill"><span className="tag">BLOG</span> B2B lead generation guides</div>
          <h1 className="blog-h1">
            B2B lead generation <span className="blog-accent">guides &amp; tips</span>
          </h1>
          <p className="blog-hero-sub">{BLOG_META.intro}</p>

          <div className="blog-filter" role="tablist" aria-label="Filter articles by topic">
            {BLOG_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={category === c}
                className={`blog-chip${category === c ? ' is-active' : ''}`}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="blog-section blog-list-section">
        <div className="wrap">
          {showFeatured && (
            <Reveal as="article" className="blog-featured" y={20}>
              <div className="blog-featured-copy">
                <span className="blog-featured-tag">Featured guide</span>
                <BlogMeta post={featured} />
                <h2><Link to={getPostUrl(featured.slug)}>{featured.title}</Link></h2>
                <p>{featured.excerpt}</p>
                <Link to={getPostUrl(featured.slug)} className="btn btn-primary">Read the guide</Link>
              </div>
              <div className="blog-featured-art" aria-hidden="true">
                <StarOrbit />
                <span className="blog-featured-icon"><BlogIcon name={featured.icon} size={44} /></span>
                <ul>
                  {featured.keywords.split(',').slice(0, 4).map((k) => <li key={k}>{k.trim()}</li>)}
                </ul>
              </div>
            </Reveal>
          )}

          <div className="blog-grid">
            {filtered.map((post, i) => (
              <Reveal key={post.slug} as="div" delay={i * 0.05} y={20}>
                <BlogCard post={post} />
              </Reveal>
            ))}
          </div>
          {filtered.length === 0 && <p className="blog-empty">No articles in this topic yet.</p>}

          <nav className="seo-industry-links" aria-label="Lead lists by industry">
            <h3>Need a lead list now? Pick an industry</h3>
            <ul>
              {['dentist-leads', 'plumber-leads', 'hvac-leads', 'roofing-leads', 'real-estate-leads', 'law-firm-leads'].map((slug) => (
                <li key={slug}><Link to={`/${slug}`}>{slug.replace('-leads', '').replace(/-/g, ' ')} leads</Link></li>
              ))}
              <li><Link to="/generate">Shopify leads</Link></li>
              <li><Link to="/custom-query">Custom query</Link></li>
            </ul>
          </nav>
        </div>
      </section>

      <CtaBanner />
      <Footer />
    </motion.div>
  );
}