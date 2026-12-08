// Maps a country name (as used in data/countries.js and
// data/catalogCountries.js) to its ISO-3166-1 alpha-2 code, and converts
// that into the corresponding flag emoji. Used by CountrySelect.jsx so
// every country dropdown (Google-search list AND Shopify Catalog list)
// automatically shows a flag next to the name.
const NAME_TO_ISO2 = {
  Afghanistan: 'AF', Albania: 'AL', Algeria: 'DZ', Andorra: 'AD', Angola: 'AO',
  Argentina: 'AR', Armenia: 'AM', Australia: 'AU', Austria: 'AT', Azerbaijan: 'AZ',
  Bahamas: 'BS', Bahrain: 'BH', Bangladesh: 'BD', Barbados: 'BB', Belarus: 'BY',
  Belgium: 'BE', Belize: 'BZ', Benin: 'BJ', Bhutan: 'BT', Bolivia: 'BO',
  'Bosnia and Herzegovina': 'BA', Botswana: 'BW', Brazil: 'BR', Brunei: 'BN', Bulgaria: 'BG',
  'Burkina Faso': 'BF', Burundi: 'BI', Cambodia: 'KH', Cameroon: 'CM', Canada: 'CA',
  'Cape Verde': 'CV', 'Central African Republic': 'CF', Chad: 'TD', Chile: 'CL', China: 'CN',
  Colombia: 'CO', Comoros: 'KM', Congo: 'CG', 'Costa Rica': 'CR', Croatia: 'HR',
  Cuba: 'CU', Cyprus: 'CY', 'Czech Republic': 'CZ', Denmark: 'DK', Djibouti: 'DJ',
  'Dominican Republic': 'DO', Ecuador: 'EC', Egypt: 'EG', 'El Salvador': 'SV', Estonia: 'EE',
  Eswatini: 'SZ', Ethiopia: 'ET', Fiji: 'FJ', Finland: 'FI', France: 'FR',
  Gabon: 'GA', Gambia: 'GM', Georgia: 'GE', Germany: 'DE', Ghana: 'GH',
  Greece: 'GR', Guatemala: 'GT', Guinea: 'GN', Guyana: 'GY', Haiti: 'HT',
  Honduras: 'HN', 'Hong Kong': 'HK', Hungary: 'HU', Iceland: 'IS', India: 'IN',
  Indonesia: 'ID', Iraq: 'IQ', Ireland: 'IE', Israel: 'IL', Italy: 'IT',
  Jamaica: 'JM', Japan: 'JP', Jordan: 'JO', Kazakhstan: 'KZ', Kenya: 'KE',
  Kuwait: 'KW', Kyrgyzstan: 'KG', Laos: 'LA', Latvia: 'LV', Lebanon: 'LB',
  Lesotho: 'LS', Liberia: 'LR', Libya: 'LY', Liechtenstein: 'LI', Lithuania: 'LT',
  Luxembourg: 'LU', Madagascar: 'MG', Malawi: 'MW', Malaysia: 'MY', Maldives: 'MV',
  Mali: 'ML', Malta: 'MT', Mauritania: 'MR', Mauritius: 'MU', Mexico: 'MX',
  Moldova: 'MD', Monaco: 'MC', Mongolia: 'MN', Montenegro: 'ME', Morocco: 'MA',
  Mozambique: 'MZ', Myanmar: 'MM', Namibia: 'NA', Nepal: 'NP', Netherlands: 'NL',
  'New Zealand': 'NZ', Nicaragua: 'NI', Niger: 'NE', Nigeria: 'NG', 'North Macedonia': 'MK',
  Norway: 'NO', Oman: 'OM', Pakistan: 'PK', Panama: 'PA', 'Papua New Guinea': 'PG',
  Paraguay: 'PY', Peru: 'PE', Philippines: 'PH', Poland: 'PL', Portugal: 'PT',
  Qatar: 'QA', Romania: 'RO', Russia: 'RU', Rwanda: 'RW', 'Saudi Arabia': 'SA',
  Senegal: 'SN', Serbia: 'RS', Seychelles: 'SC', 'Sierra Leone': 'SL', Singapore: 'SG',
  Slovakia: 'SK', Slovenia: 'SI', Somalia: 'SO', 'South Africa': 'ZA', 'South Korea': 'KR',
  'South Sudan': 'SS', Spain: 'ES', 'Sri Lanka': 'LK', Sudan: 'SD', Suriname: 'SR',
  Sweden: 'SE', Switzerland: 'CH', Taiwan: 'TW', Tajikistan: 'TJ', Tanzania: 'TZ',
  Thailand: 'TH', Togo: 'TG', 'Trinidad and Tobago': 'TT', Tunisia: 'TN', Turkey: 'TR',
  Turkmenistan: 'TM', Uganda: 'UG', Ukraine: 'UA', 'United Arab Emirates': 'AE',
  'United Kingdom': 'GB', 'United States': 'US', Uruguay: 'UY', Uzbekistan: 'UZ',
  Vanuatu: 'VU', Venezuela: 'VE', Vietnam: 'VN', Yemen: 'YE', Zambia: 'ZM', Zimbabwe: 'ZW',
};

export function getFlagEmoji(countryName) {
  const iso2 = NAME_TO_ISO2[countryName];
  if (!iso2) return '';
  return iso2
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

// Real flag IMAGE url (flagcdn.com — free, no API key needed) for a given
// country name. Preferred over getFlagEmoji() for on-screen rendering:
// emoji flags render as plain two-letter codes (e.g. "US") on Windows
// Chrome/Edge because Windows ships no color flag-emoji font, so an actual
// image is the only way to reliably show a flag there. `width` controls
// which pre-rendered PNG size we request from flagcdn (20/40/80...).
export function getFlagUrl(countryName, width = 40) {
  const iso2 = NAME_TO_ISO2[countryName];
  if (!iso2) return '';
  return `https://flagcdn.com/w${width}/${iso2.toLowerCase()}.png`;
}

// Same lookup, just exposing the raw ISO-2 code (e.g. "US") in case it's
// needed for alt text or anything else.
export function getIso2(countryName) {
  return NAME_TO_ISO2[countryName] || '';
}

export default NAME_TO_ISO2;