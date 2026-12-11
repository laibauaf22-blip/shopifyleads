// The three Custom Query sections (see LeadTypePicker.jsx / CustomQueryPage.jsx).
// `focus` is sent to the backend as `leadFocus` (see backend
// services/leadFocusService.js). Every lead still shows ALL its data; the
// focus decides which leads count toward the requested number and which
// column comes first.
export const LEAD_TYPES = [
  {
    focus: 'phone',
    slug: 'calling',
    title: 'Leads for calling',
    short: 'Calling',
    description: 'Businesses with a phone number you can call today.',
    requirement: 'Every lead has a phone number',
    formTitle: 'Get leads for calling',
    formIntro: 'Each lead comes with a working phone number. Emails are included when we find them.',
  },
  {
    focus: 'email',
    slug: 'email-marketing',
    title: 'Leads for email marketing',
    short: 'Email marketing',
    description: 'Businesses with an email address for your campaigns.',
    requirement: 'Every lead has an email address',
    formTitle: 'Get leads for email marketing',
    formIntro: 'Each lead comes with an email address. Phone numbers are included when we find them.',
  },
  {
    focus: 'mature',
    slug: 'mature',
    title: 'Mature leads',
    short: 'Mature',
    description: 'Complete contacts you can reach by phone and by email.',
    requirement: 'Every lead has a phone number and an email',
    formTitle: 'Get mature leads',
    formIntro: 'Each lead comes with both a phone number and an email address.',
  },
];

export const LEAD_COUNT_PRESETS = [10, 25, 50, 100];
export const MAX_TARGET_LEADS = 500;

export function getLeadType(focus) {
  return LEAD_TYPES.find((t) => t.focus === focus) || null;
}