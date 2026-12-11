import React from 'react';
import { LEAD_TYPES } from '../data/leadTypes.js';
import './leadType.css';

// First screen of the Custom Query page: the user picks WHY they need leads
// (calling / email marketing / mature) before the search form opens.
function LeadTypeIcon({ focus }) {
  const common = {
    width: 26,
    height: 26,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  if (focus === 'phone') {
    return (
      <svg {...common}>
        <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z" />
      </svg>
    );
  }
  if (focus === 'email') {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" />
    </svg>
  );
}

export default function LeadTypePicker({ onSelect }) {
  return (
    <div className="lt-picker" role="list">
      {LEAD_TYPES.map((t) => (
        <button
          key={t.focus}
          type="button"
          role="listitem"
          className={`lt-card lt-card-${t.focus}`}
          onClick={() => onSelect(t.focus)}
        >
          <span className="lt-card-icon">
            <LeadTypeIcon focus={t.focus} />
          </span>
          <span className="lt-card-title">{t.title}</span>
          <span className="lt-card-desc">{t.description}</span>
          <span className="lt-card-req">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
            {t.requirement}
          </span>
          <span className="lt-card-cta">Choose</span>
        </button>
      ))}
    </div>
  );
}

export { LeadTypeIcon };