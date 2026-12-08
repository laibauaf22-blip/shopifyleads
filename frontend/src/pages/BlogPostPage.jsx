import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import CtaBanner from '../components/CtaBanner.jsx';
import Reveal from '../components/Reveal.jsx';
import BlogCard, { BlogIcon, BlogMeta } from '../components/BlogCard.jsx';
import { pageMotionProps } from '../utils/pageTransition.js';
import useSeo from '../hooks/useSeo.js';
import { getSiteUrl, INDUSTRIES } from '../data/industries.js';
import { getPostBySlug, getRelatedPosts, getPostUrl, parseInline, getReadTime } from '../data/blogPosts.js';
import './blog.css';

// Renders "text [link](/path) text" as React nodes (internal links use <Link>).
function Inline({ text }) {
  return parseInline(text).map((seg, i) => {
    if (!seg.href) return <React.Fragment key={i}>{seg.text}</React.Fragment>;
    return seg.href.startsWith('/') ? (
      <Link key={i} to={seg.href}>{seg.text}</Link>
    ) : (
      <a key={i} href={seg.href} target="_blank" rel="noopener noreferrer">{seg.text}</a>
    );
  });
}

function Block({ b }) {
  if (b.p) return <p><Inline text={b.p} /></p>;
  if (b.h3) return <h3>{b.h3}</h3>;
  if (b.ul) return <ul className="post-list">{b.ul.map((x) => <li key={x}><Inline text={x} /></li>)}</ul>;
  if (b.ol) {
    return (
      <ol className="post-steps">
        {b.ol.map((x, i) => (
          <li key={x.t}>
            <span className="post-step-num">{i + 1}</span>
            <div><strong>{x.t}</strong><p><Inline text={x.d} /></p></div>
          </li>
        ))}
      </ol>
    );
  }
  if (b.note) return <aside className="post-callout"><strong>{b.label || 'Pro tip'}</strong><p><Inline text={b.note} /></p></aside>;
  if (b.quote) {
    return (
      <figure className="post-template">
        <figcaption>{b.label || 'Template'}</figcaption>
        <pre>{b.quote}</pre>
      </figure>
    );
  }
  return null;
}

export default function BlogPostPage() {
  const { slug } = useParams();
  const post = getPostBySlug(slug);
  const site = getSiteUrl();
  const url = `${site}${getPostUrl(slug || '')}`;
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState('');

  useSeo(
    post
      ? {
          title: post.metaTitle,
          description: post.metaDesc,
          keywords: post.keywords,
          canonical: url,
          image: `${site}/og-image.png`,
          jsonLd: {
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
                image: `${site}/og-image.png`,
                author: { '@type': 'Organization', name: 'Scrappx' },
                publisher: { '@type': 'Organization', name: 'Scrappx', logo: { '@type': 'ImageObject', url: `${site}/favicon.png` } },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
                  { '@type': 'ListItem', position: 2, name: 'Blog', item: `${site}/blog` },
                  { '@type': 'ListItem', position: 3, name: post.title, item: url },
                ],
              },
              {
                '@type': 'FAQPage',
                mainEntity: post.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
              },
            ],
          },
        }
      : { title: 'Article not found | Scrappx' }
  );

  // Reading progress bar + active table-of-contents item.
  useEffect(() => {
    if (!post) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = document.documentElement;
        const max = el.scrollHeight - el.clientHeight;
        setProgress(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    let io;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && setActiveId(e.target.id)),
        { rootMargin: '-90px 0px -65% 0px' }
      );
      post.sections.forEach((s) => {
        const node = document.getElementById(s.id);
        if (node) io.observe(node);
      });
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
      if (io) io.disconnect();
    };
  }, [post]);

  if (!post) {
    return (
      <motion.div className="page" {...pageMotionProps}>
        <Header />
        <section className="blog-section blog-hero">
          <div className="wrap blog-notfound">
            <h1 className="blog-h1">Article not found</h1>
            <p className="blog-hero-sub">That article does not exist or was moved.</p>
            <Link to="/blog" className="btn btn-primary">Back to the blog</Link>
          </div>
        </section>
        <Footer />
      </motion.div>
    );
  }

  const related = getRelatedPosts(post, 3);
  const relatedIndustries = (post.industries || []).map((s) => INDUSTRIES.find((i) => i.slug === s)).filter(Boolean);

  return (
    <motion.div className="page" {...pageMotionProps}>
      <div className="post-progress" style={{ width: `${progress}%` }} aria-hidden="true" />
      <Header />

      <section className="blog-section post-hero">
        <div className="wrap post-hero-inner">
          <nav className="blog-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <Link to="/blog">Blog</Link>
            <span aria-hidden="true">/</span>
            <span>{post.category}</span>
          </nav>
          <span className="post-cat"><BlogIcon name={post.icon} size={16} /> {post.category}</span>
          <h1 className="blog-h1 post-h1">{post.title}</h1>
          <p className="blog-hero-sub">{post.excerpt}</p>
          <BlogMeta post={post} />
        </div>
      </section>

      <section className="blog-section post-body-section">
        <div className="wrap post-layout">
          <article className="post-article">
            <p className="post-intro"><Inline text={post.intro} /></p>

            {post.sections.map((s) => (
              <section key={s.id} id={s.id} className="post-section">
                <h2>{s.h2}</h2>
                {s.blocks.map((b, i) => <Block key={i} b={b} />)}
              </section>
            ))}

            <section id="faq" className="post-section post-faq">
              <h2>Frequently asked questions</h2>
              {post.faqs.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </section>

            {relatedIndustries.length > 0 && (
              <nav className="post-industries" aria-label="Related lead lists">
                <h3>Related lead lists</h3>
                <ul>
                  {relatedIndustries.map((i) => (
                    <li key={i.slug}><Link to={`/${i.slug}`}>{i.name} leads</Link></li>
                  ))}
                </ul>
              </nav>
            )}
          </article>

          <aside className="post-side">
            <div className="post-toc">
              <h4>In this article</h4>
              <ul>
                {post.sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className={activeId === s.id ? 'is-active' : undefined}>{s.h2}</a>
                  </li>
                ))}
                <li><a href="#faq" className={activeId === 'faq' ? 'is-active' : undefined}>FAQ</a></li>
              </ul>
              <span className="post-toc-time">{getReadTime(post)} min read</span>
            </div>

            <div className="post-cta-card">
              <h4>Build your lead list in minutes</h4>
              <p>Business names, websites, phones and emails by city or ZIP code, exported to Excel.</p>
              <Link to="/custom-query" className="btn post-cta-btn">Generate leads</Link>
              <Link to="/generate" className="post-cta-link">Looking for Shopify leads?</Link>
            </div>
          </aside>
        </div>
      </section>

      <section className="blog-section post-related">
        <div className="wrap">
          <Reveal as="div" className="section-head">
            <div className="eyebrow" style={{ justifyContent: 'center' }}>keep reading</div>
            <h2>More lead generation guides</h2>
          </Reveal>
          <div className="blog-grid">
            {related.map((p) => <BlogCard key={p.slug} post={p} />)}
          </div>
        </div>
      </section>

      <CtaBanner />
      <Footer />
    </motion.div>
  );
}