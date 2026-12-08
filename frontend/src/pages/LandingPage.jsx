import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Hero from '../components/Hero.jsx';
import IndustriesGrid from '../components/IndustriesGrid.jsx';
import TrustedBy from '../components/TrustedBy.jsx';
import WhyChooseUs from '../components/WhyChooseUs.jsx';
import ProductShowcase from '../components/ProductShowcase.jsx';
import HowItWorks from '../components/HowItWorks.jsx';
import StatsBar from '../components/StatsBar.jsx';
import SeoContent from '../components/SeoContent.jsx';
import Faq from '../components/Faq.jsx';
import AskAi from '../components/AskAi.jsx';
import Contact from '../components/Contact.jsx';
import CtaBanner from '../components/CtaBanner.jsx';
import SampleLeadsOffer from '../components/SampleLeadsOffer.jsx';
import Footer from '../components/Footer.jsx';
import { pageMotionProps } from '../utils/pageTransition.js';
import { scrollToSection } from '../utils/scrollToSection.js';
import useSeo from '../hooks/useSeo.js';
import { getSiteUrl } from '../data/industries.js';
import { HOME_META, HOME_FAQS } from '../data/homeSeo.js';
import { softwareJsonLd } from '../data/aiFacts.js';

// The marketing/landing page. No scraping logic lives here — its only job
// is to explain the product and send the user to an industry page or /generate (the LeadsPage)
// via the "Generate leads" CTAs inside Header/Hero/HowItWorks.
export default function LandingPage() {
  const location = useLocation();
  const site = getSiteUrl();

  useSeo({
    title: HOME_META.title,
    description: HOME_META.description,
    keywords: HOME_META.keywords,
    canonical: `${site}/`,
    image: `${site}/og-image.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': `${site}/#website`,
          url: `${site}/`,
          name: 'Scrappx',
          description: HOME_META.description,
        },
        {
          '@type': 'Organization',
          '@id': `${site}/#organization`,
          name: 'Scrappx',
          url: `${site}/`,
          logo: `${site}/favicon.png`,
        },
        softwareJsonLd(site),
        {
          '@type': 'FAQPage',
          mainEntity: HOME_FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        },
      ],
    },
  });

  // Step 2 — cross-page section scrolling. When Header navigates here from
  // another route with a "/#<id>" hash (e.g. clicking Home/FAQs/Contact
  // while on /generate), React Router doesn't auto-scroll on SPA route
  // changes. Once this page has mounted (and its own enter transition has
  // had a moment to settle), pick up the hash and scroll to the matching
  // section ourselves — scrollToSection also accounts for the sticky
  // header's height so it doesn't overlap the section's top content.
  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    const timer = setTimeout(() => {
      scrollToSection(id);
    }, 500); // ~matches pageMotionProps enter duration so layout has settled
    return () => clearTimeout(timer);
  }, [location.hash]);

  return (
    <motion.div className="page" {...pageMotionProps}>
      {/* eslint-disable-next-line react/no-danger */}
      <div style={{ display: 'none' }} dangerouslySetInnerHTML={{ __html: '<!-- Built by Lakhan -->' }} />
      <Header />
      <Hero />
      <SampleLeadsOffer />
      <IndustriesGrid />
      <TrustedBy />
      <WhyChooseUs />
      <ProductShowcase />
      <HowItWorks />
      <StatsBar />
      <SeoContent />
      <AskAi />
      <Faq />
      <Contact />
      <CtaBanner />
      <Footer />
    </motion.div>
  );
}