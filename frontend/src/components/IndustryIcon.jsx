import React from 'react';

// Small stroke icons (24x24) keyed by the `icon` field in data/industries.js.
const PATHS = {
  tooth: <path d="M7 3c-2.5 0-4 2-4 4.5C3 11 5 12 5.5 15c.4 2.5 1 6 2.5 6s1.5-4 4-4 2.5 4 4 4 2.1-3.5 2.5-6c.5-3 2.5-4 2.5-7.5C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3Z" />,
  cross: <><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></>,
  scissors: <><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></>,
  leaf: <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10ZM2 21c0-3 1.9-5.5 5-6.5" />,
  spine: <><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /><path d="M7 5h3M14 5h3M7 12h3M14 12h3M7 19h3M14 19h3" /></>,
  heartbeat: <path d="M3 12h4l2-5 4 10 2-5h6" />,
  paw: <><circle cx="6" cy="10" r="1.8" /><circle cx="10" cy="5.5" r="1.8" /><circle cx="14" cy="5.5" r="1.8" /><circle cx="18" cy="10" r="1.8" /><path d="M12 11c-3 0-5 3-5 5.5 0 2 1.5 2.5 3 2.5 1 0 1.5-.5 2-.5s1 .5 2 .5c1.5 0 3-.5 3-2.5 0-2.500-2-5.500-5-5.500Z" /></>,
  wrench: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.500 2.500-2.500-.5-.5-2.500 2.500-2.500Z" />,
  bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />,
  fan: <><circle cx="12" cy="12" r="1.5" /><path d="M12 10.5C12 6 13 3 16 3c2 0 2.500 2.500 1 4-1 1-3 2.500-5 3.500ZM13.500 12c4.500 0 7.500 1 7.500 4 0 2-2.500 2.500-4 1-1-1-2.500-3-3.500-5ZM12 13.500C12 18 11 21 8 21c-2 0-2.500-2.500-1-4 1-1 3-2.500 5-3.500ZM10.500 12C6 12 3 11 3 8c0-2 2.500-2.500 4-1 1 1 2.500 3 3.500 5Z" /></>,
  roof: <path d="M3 12 12 4l9 8M5 10v10h14V10M10 20v-6h4v6" />,
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800L12 3ZM19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8L19 16Z" />,
  home: <path d="M3 11 12 3l9 8M5 9.5V21h5v-6h4v6h5V9.5" />,
  scale: <path d="M12 3v18M6 21h12M5 7h14M5 7l-3 7a3.500 3.500 0 0 0 6 0L5 7ZM19 7l-3 7a3.500 3.500 0 0 0 6 0l-3-7Z" />,
  calculator: <><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M8 6h8M8 11h2M14 11h2M8 15h2M14 15h2M8 19h2M14 19h2" /></>,
  shield: <path d="M12 2l8 4v6c0 5-3.400 8.700-8 10-4.600-1.300-8-5-8-10V6l8-4ZM9 12l2 2 4-4" />,
  fork: <path d="M7 2v8a2 2 0 0 0 2 2v10M5 2v6M9 2v6M17 22V2c-2.500 1.500-3 5-3 8s1 3 3 3" />,
  car: <path d="M5 11l1.600-4.500A2 2 0 0 1 8.500 5h7a2 2 0 0 1 1.900 1.500L19 11M3 17v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4M3 17h18M3 17v2h3v-2M18 17v2h3v-2M7 14h.01M17 14h.01" />,
  dumbbell: <path d="M6.500 6.500v11M17.500 6.500v11M3 9v6M21 9v6M6.500 12h11" />,
  camera: <><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.500" /></>,
};

export default function IndustryIcon({ name, size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name] || PATHS.cross}
    </svg>
  );
}