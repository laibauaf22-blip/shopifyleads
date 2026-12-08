import React from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import './compare.css';

export default function CompareNotFound() {
  return (
    <div className="page">
      <Header />
      <section className="cmp-section cmp-hero">
        <div className="wrap">
          <h1 className="cmp-h1">Comparison not found</h1>
          <p className="cmp-hero-sub">We could not find that comparison. Browse all Scrappx comparisons instead.</p>
          <div className="cmp-cta-row">
            <Link to="/compare" className="btn btn-primary">See all comparisons</Link>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}