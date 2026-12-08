// Country name + calling code list used by CountrySelect.jsx for
// "Search by Google" mode. This is DELIBERATELY separate from
// data/catalogCountries.js, which has the full country list used only by
// "Search by Shopify Catalog" mode — see CountrySelect.jsx/SearchForm.jsx.
// `code` is the dialing/calling code (e.g. "+1"); multiple countries can
// legitimately share the same code (e.g. +1 for US/Canada/Caribbean nations).
export const COUNTRIES = [
  { name: 'United States', code: '+1' },
  { name: 'United Kingdom', code: '+44' },
  { name: 'Canada', code: '+1' },
];

export function formatCountryOption({ name, code }) {
  return `${name} (${code})`;
}