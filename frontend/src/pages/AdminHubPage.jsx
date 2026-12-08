import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { useAuthUser } from '../utils/auth.js';
import { pageMotionProps } from '../utils/pageTransition.js';
import './progressReport.css';
import './adminPerformance.css';

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

const BOXES = [
  {
    to: '/admin/dashboard',
    color: 'violet',
    title: 'Admin Page',
    text: 'Site-wide analytics across every user: leads, searches, Serper credits and user activity.',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3z" />
        <polyline points="9 12 11 14 15 10" />
      </svg>
    ),
  },
  {
    to: '/admin/performance',
    color: 'teal',
    title: 'Team Performance',
    text: 'See how each member’s leads turned into useful leads and meetings, with rankings and trends.',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
        <path d="M16 4.5a3.5 3.5 0 0 1 0 7" />
        <path d="M18 14.3c2.3.6 3.5 2.4 3.5 5.7" />
      </svg>
    ),
  },
  {
    to: '/admin/analytics',
    color: 'sky',
    title: 'Analytics',
    text: 'Enter each member’s useful leads and meetings for a day, so Team Performance stays up to date.',
    icon: (
      <svg {...ICON_PROPS}>
        <line x1="4" y1="20" x2="20" y2="20" />
        <rect x="5" y="11" width="3.5" height="7" rx="1" />
        <rect x="10.25" y="6" width="3.5" height="12" rx="1" />
        <rect x="15.5" y="9" width="3.5" height="9" rx="1" />
      </svg>
    ),
  },
  {
    to: '/admin/guest-leads',
    color: 'coral',
    title: 'Guest Free Leads',
    text: 'Visitors who tried the free preview without logging in: what they searched and the sample leads they saw.',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
        <path d="M18.5 3.5v4M16.5 5.5h4" />
      </svg>
    ),
  },
  {
    to: '/admin/traffic',
    color: 'sky',
    title: 'Traffic & Visitors',
    text: 'Where visitors come from, their country and device, time on each page and everything they did.',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
      </svg>
    ),
  },
];

// Landing page of the admin area (/admin): one box per admin page.
export default function AdminHubPage() {
  const user = useAuthUser();

  if (!user) return <Navigate to="/login" replace />;
  if (!user.isAdmin) return <Navigate to="/" replace />;

  return (
    <motion.div {...pageMotionProps}>
      <Header />
      <main className="pr-page">
        <div className="wrap">
          <div className="pr-page-head">
            <div>
              <h1>Admin</h1>
              <p>Choose what you want to open.</p>
            </div>
          </div>

          <div className="ah-grid">
            {BOXES.map((b) => (
              <Link key={b.to} to={b.to} className={`ah-card ah-card--${b.color}`}>
                <span className="ah-icon">{b.icon}</span>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
                <span className="ah-open">Open</span>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </motion.div>
  );
}