import React from 'react';

// How a member's overall success % compares with the team's average
// (computed on the backend — see performanceController.js#statusFor).
export const STATUS_META = {
  above: { label: 'Above team average', short: 'Above average', className: 'ap-badge--above' },
  on_par: { label: 'On par with team', short: 'On par', className: 'ap-badge--par' },
  below: { label: 'Below team average', short: 'Below average', className: 'ap-badge--below' },
  no_data: { label: 'No data entered yet', short: 'No data', className: 'ap-badge--none' },
};

export default function PerformanceStatusBadge({ status, large = false }) {
  const meta = STATUS_META[status] || STATUS_META.no_data;
  return <span className={`ap-badge ${meta.className}${large ? ' ap-badge--lg' : ''}`}>{large ? meta.label : meta.short}</span>;
}