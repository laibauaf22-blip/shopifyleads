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
  pill: <><rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)" /><path d="M9.5 9.5l5 5" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  face: <><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c1 1.2 2.1 1.8 3.5 1.8s2.5-.6 3.5-1.8M9 9.5h.01M15 9.5h.01" /></>,
  hand: <path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 11V3.5a1.5 1.5 0 0 1 3 0V11M14 11V5a1.5 1.5 0 0 1 3 0v8M8 13l-1.500-2a1.500 1.500 0 0 0-2.400 1.800L7 18c1.200 2 3 3 5.500 3 3.500 0 6-2.500 6-6v-2" />,
  tree: <><path d="M12 22v-6" /><path d="M12 16a5 5 0 0 0 4.500-7.200A4.500 4.500 0 0 0 12 3a4.500 4.500 0 0 0-4.500 5.800A5 5 0 0 0 12 16Z" /></>,
  bug: <><rect x="8" y="8" width="8" height="11" rx="4" /><path d="M12 8V5M9 4l1.500 2M15 4l-1.500 2M8 12H4M16 12h4M8.500 16l-3 2M15.500 16l3 2M8.500 9l-3-2M15.500 9l3-2" /></>,
  paintbrush: <><rect x="3" y="3" width="14" height="6" rx="1.500" /><path d="M17 6h3v6H12v3" /><rect x="10.500" y="15" width="3" height="6" rx="1" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l3 3M14 9l2 2" /></>,
  truck: <><path d="M2 6h11v10H2ZM13 9h4l3 3v4h-7" /><circle cx="6.500" cy="18" r="2" /><circle cx="16.500" cy="18" r="2" /></>,
  sofa: <path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M2 14a2 2 0 0 1 4 0v1h12v-1a2 2 0 0 1 4 0v4H2ZM5 18v2M19 18v2" />,
  drop: <path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11Z" />,
  megaphone: <path d="M3 10v4h3l8 4V6L6 10H3ZM17 9a4 4 0 0 1 0 6M7 14l1 6h3l-1-5" />,
  laptop: <><rect x="4" y="4" width="16" height="11" rx="1.500" /><path d="M2 19h20" /></>,
  bank: <path d="M3 10 12 4l9 6M5 10v8M9.500 10v8M14.500 10v8M19 10v8M3 20h18" />,
  book: <><path d="M4 19.500A2.500 2.500 0 0 1 6.500 17H20V3H6.500A2.500 2.500 0 0 0 4 5.500Z" /><path d="M4 19.500A2.500 2.500 0 0 0 6.500 22H20v-5" /></>,
  baby: <><circle cx="12" cy="12" r="9" /><path d="M9 10h.01M15 10h.01M9.500 15c.8.7 1.600 1 2.500 1s1.700-.3 2.500-1M12 3c1.500 0 2 1.200 1 2" /></>,
  bed: <path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7.500 11.500h.01" />,
  plane: <path d="M21 4 3 11l7 3 3 7 8-17ZM10 14 21 4" />,
  flower: <><circle cx="12" cy="12" r="2.500" /><path d="M12 9.500C10.500 7 10.500 4 12 3c1.500 1 1.500 4 0 6.500ZM14.500 12c2.500-1.500 5.500-1.500 6.500 0-1 1.500-4 1.500-6.500 0ZM12 14.500c1.500 2.500 1.500 5.500 0 6.500-1.500-1-1.500-4 0-6.500ZM9.500 12c-2.500 1.500-5.500 1.500-6.500 0 1-1.500 4-1.500 6.500 0Z" /></>,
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