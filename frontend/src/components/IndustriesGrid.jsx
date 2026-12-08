import React from 'react';
import { Link } from 'react-router-dom';
import Reveal from './Reveal.jsx';
import IndustryIcon from './IndustryIcon.jsx';
import { INDUSTRIES } from '../data/industries.js';
import './industry.css';

// Homepage section: one card per entry in data/industries.js. Add an industry
// there and its card (and link to /<slug>) shows up here automatically.
// Each card is a real <Link>, so Google can follow it as an internal link.
export default function IndustriesGrid() {
  return (
    <section id="industries" className="ind-section">
      <div className="wrap">
        <Reveal as="div" className="section-head">
          <div className="eyebrow" style={{ justifyContent: 'center' }}>industries</div>
          <h2>Pick your industry, get the leads</h2>
          <p>
            Pick your target market. Each page has the search already set up for that industry:
            choose a country, add a town or ZIP codes, and export names, websites, phones and emails.
          </p>
        </Reveal>

        <ul className="industries-grid">
          {INDUSTRIES.map((industry, idx) => (
            <Reveal as="li" key={industry.slug} delay={(idx % 4) * 0.06} y={20}>
              <Link
                to={`/${industry.slug}`}
                className="industry-card"
                title={`${industry.name} lead list`}
              >
                <span className="industry-card-icon">
                  <IndustryIcon name={industry.icon} size={24} />
                </span>
                <span className="industry-card-name">{industry.name}</span>
                <span className="industry-card-desc">{industry.tagline}</span>
                <span className="industry-card-link">
                  Get {industry.singular} leads <span aria-hidden="true">&rarr;</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}