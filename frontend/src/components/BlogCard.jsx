import React from 'react';
import { Link } from 'react-router-dom';
import { getPostUrl, getReadTime, formatPostDate } from '../data/blogPosts.js';

// Small inline icon set for blog posts (keys match `icon` in data/blogPosts.js)
const ICONS = {
  target: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01" />,
  map: <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />,
  mail: <path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 6l9 7 9-7" />,
  cart: <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6M10 20.5h.01M17 20.5h.01" />,
  shield: <path d="M12 3l8 4v5c0 4.5-3.4 7.9-8 9-4.6-1.1-8-4.5-8-9V7zM9.5 12l2 2 3.5-3.5" />,
};

export function BlogIcon({ name, size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name] || ICONS.target}
    </svg>
  );
}

export function BlogMeta({ post }) {
  return (
    <div className="blog-meta">
      <time dateTime={post.date}>{formatPostDate(post.date)}</time>
      <span aria-hidden="true">&middot;</span>
      <span>{getReadTime(post)} min read</span>
    </div>
  );
}

// Card used in the /blog grid and in "keep reading" lists.
export default function BlogCard({ post }) {
  const url = getPostUrl(post.slug);
  return (
    <article className="blog-card">
      <Link to={url} className="blog-card-media" aria-label={post.title} tabIndex={-1}>
        <span className="blog-card-icon"><BlogIcon name={post.icon} size={28} /></span>
        <span className="blog-card-cat">{post.category}</span>
      </Link>
      <div className="blog-card-body">
        <BlogMeta post={post} />
        <h3 className="blog-card-title"><Link to={url}>{post.title}</Link></h3>
        <p className="blog-card-excerpt">{post.excerpt}</p>
        <Link to={url} className="blog-card-link">
          Read article
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </Link>
      </div>
    </article>
  );
}