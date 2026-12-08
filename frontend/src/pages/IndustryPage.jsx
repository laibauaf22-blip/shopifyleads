import React from 'react';
import CustomQueryPage from './CustomQueryPage.jsx';
import useSeo from '../hooks/useSeo.js';
import { getIndustryFaqs, getSiteUrl } from '../data/industries.js';

// Reusable template behind every /<industry>-leads URL. All copy comes from
// data/industries.js; the scraping flow is the existing CustomQueryPage, so
// search, export, queue and the login gate behave exactly as before.
export default function IndustryPage({ industry }) {
  const site = getSiteUrl();
  const url = `${site}/${industry.slug}`;

  useSeo({
    title: industry.metaTitle,
    description: industry.metaDesc,
    canonical: url,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: industry.metaTitle,
          description: industry.metaDesc,
          isPartOf: { '@type': 'WebSite', url: site },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
            { '@type': 'ListItem', position: 2, name: `${industry.name} Lead List`, item: url },
          ],
        },
        {
          '@type': 'FAQPage',
          mainEntity: getIndustryFaqs(industry).map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        },
      ],
    },
  });

  return <CustomQueryPage industry={industry} />;
}