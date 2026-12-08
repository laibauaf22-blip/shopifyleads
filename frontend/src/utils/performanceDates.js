// Shared by the Team Performance pages. Every "day" here is a Pakistan
// calendar day (UTC+5, no DST) written as 'YYYY-MM-DD' — same timezone the
// backend (performanceController.js) uses.
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

export function todayPkt() {
  return new Date(Date.now() + PKT_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function mondayOf(day) {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

export function isValidDay(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str) && !isNaN(new Date(`${str}T00:00:00Z`).getTime());
}

export function presetRange(key, today) {
  switch (key) {
    case 'today':
      return { from: today, to: today };
    case 'week':
      return { from: mondayOf(today), to: today };
    case 'month':
      return { from: `${today.slice(0, 8)}01`, to: today };
    default:
      return { from: today, to: today };
  }
}

export const PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'custom', label: 'Custom' },
];

export function formatDay(day, withYear = false) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

export function formatRange(range) {
  if (!range) return 'Pick a date range';
  return range.from === range.to
    ? formatDay(range.from, true)
    : `${formatDay(range.from)} – ${formatDay(range.to, true)}`;
}

export const fmtNum = (n) => (n ?? 0).toLocaleString();
export const fmtPct = (v) => (v === null || v === undefined ? '—' : `${v}%`);
export const displayName = (r) => r.name || r.email?.split('@')[0] || `User #${r.userId}`;