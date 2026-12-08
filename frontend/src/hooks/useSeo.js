import { useEffect } from 'react';

// Lightweight per-page SEO helper (no extra dependency). Sets <title>,
// meta description, canonical, Open Graph / Twitter tags and an optional
// JSON-LD block, then restores the previous values when the page unmounts
// so other routes keep their own metadata.
function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  const existed = !!el;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  const prev = el.getAttribute('content');
  el.setAttribute('content', content);
  return () => {
    if (!existed) el.remove();
    else if (prev !== null) el.setAttribute('content', prev);
  };
}

export default function useSeo({ title, description, canonical, jsonLd, keywords, image }) {
  const ldKey = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const prevTitle = document.title;
    if (title) document.title = title;

    const undo = [];
    if (description) {
      undo.push(upsertMeta('name', 'description', description));
      undo.push(upsertMeta('property', 'og:description', description));
      undo.push(upsertMeta('name', 'twitter:description', description));
    }
    if (title) {
      undo.push(upsertMeta('property', 'og:title', title));
      undo.push(upsertMeta('name', 'twitter:title', title));
    }
    if (keywords) undo.push(upsertMeta('name', 'keywords', keywords));
    if (image) {
      undo.push(upsertMeta('property', 'og:image', image));
      undo.push(upsertMeta('name', 'twitter:image', image));
      undo.push(upsertMeta('name', 'twitter:card', 'summary_large_image'));
    }
    undo.push(upsertMeta('property', 'og:type', 'website'));
    if (canonical) undo.push(upsertMeta('property', 'og:url', canonical));

    let link = null;
    let linkExisted = false;
    let prevHref = null;
    if (canonical) {
      link = document.head.querySelector('link[rel="canonical"]');
      linkExisted = !!link;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      prevHref = link.getAttribute('href');
      link.setAttribute('href', canonical);
    }

    // Remove the JSON-LD that scripts/prerender.mjs baked into the static
    // HTML, so the runtime one below does not duplicate it.
    document.head.querySelectorAll('script[data-prerender]').forEach((el) => el.remove());

    let script = null;
    if (ldKey) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo', 'page');
      script.text = ldKey;
      document.head.appendChild(script);
    }

    return () => {
      document.title = prevTitle;
      undo.forEach((fn) => fn());
      if (link) {
        if (!linkExisted) link.remove();
        else if (prevHref !== null) link.setAttribute('href', prevHref);
      }
      if (script) script.remove();
    };
  }, [title, description, canonical, ldKey, keywords, image]);
}