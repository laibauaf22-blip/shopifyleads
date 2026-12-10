import React from 'react';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Contact from '../components/Contact.jsx';
import Footer from '../components/Footer.jsx';
import { pageMotionProps } from '../utils/pageTransition.js';
import useSeo from '../hooks/useSeo.js';
import { getSiteUrl } from '../data/industries.js';

// /contact: standalone Contact us page (linked from the footer). The form and
// the info card are the same Contact component that used to sit at the bottom
// of the homepage.
export default function ContactPage() {
  const site = getSiteUrl();
  const url = `${site}/contact`;

  useSeo({
    title: 'Contact Scrappx: Get in Touch With Our Team',
    description:
      'Contact the Scrappx team with questions about B2B lead lists, ZIP code and city searches, pricing or custom lead generation. Send a message or email us.',
    canonical: url,
    image: `${site}/og-image.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'ContactPage',
          '@id': `${url}#webpage`,
          url,
          name: 'Contact Scrappx',
          isPartOf: { '@type': 'WebSite', url: site },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
            { '@type': 'ListItem', position: 2, name: 'Contact', item: url },
          ],
        },
      ],
    },
  });

  return (
    <motion.div className="page" {...pageMotionProps}>
      <Header />
      <Contact />
      <Footer />
    </motion.div>
  );
}