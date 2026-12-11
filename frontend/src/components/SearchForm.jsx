import React, { useState } from 'react';
import CountrySelect from './CountrySelect.jsx';
import TownSelect from './TownSelect.jsx';
import NicheSelect from './NicheSelect.jsx';
import ZipEditModal from './ZipEditModal.jsx';
import { SHOPIFY_NICHES, SHOPIFY_NICHE_CATEGORIES } from '../data/shopifyNiches.js';
// Separate, much larger country list used for 'shopify_catalog' source AND
// custom_query mode (both need to search any country, not just the default
// 3-country Google-search list). "Search by Google" (standard mode) keeps
// using CountrySelect's default (data/countries.js).
import { CATALOG_COUNTRIES } from '../data/catalogCountries.js';
import { LEAD_COUNT_PRESETS, MAX_TARGET_LEADS } from '../data/leadTypes.js';
import './leadType.css';
import './guestPreview.css';
import './guidedForm.css';

// Value used for the "no niche" choice in the dropdown. Kept as a plain
// string (not '') so it still displays as a normal-looking selected option
// in NicheSelect's trigger button; it's converted to an empty productType
// right before the request is sent (see effectiveNiche below).
const NICHE_NONE = 'None';

// Same category list NicheSelect normally receives, with a standalone
// "None" choice pinned above every other group so it's always visible at
// the top of the panel (and matches when the user searches "none").
const NICHE_CATEGORIES_WITH_NONE = [
  { category: 'General', items: [NICHE_NONE] },
  ...SHOPIFY_NICHE_CATEGORIES,
];

const MAX_ZIP_CODES = 50;

const ZIP_TOKEN = '{ZIP}';

// Default quote ("must-have") state of each part of the search query. The user
// can only flip these on/off by clicking a part — nothing else in the query
// is editable (Country / Niche / Town / ZIP are changed via their own fields).
const DEFAULT_QUOTES = { country: false, shopify: true, niche: true, query: false, town: false };

// `mode` prop:
//   'standard'     (default) — the existing Google / Shopify Catalog toggle,
//                    with the Niche dropdown. Used on /generate.
//   'custom_query' — Custom Query page (source: "custom_query"). No source
//                    toggle (source is fixed), and the Niche dropdown is
//                    replaced with a free-text "Search query" input instead.
//                    Everything else (Country/Town/ZIP-batch fields, preview
//                    line, submit button) is shared with 'standard' so the
//                    two forms never drift apart by accident.
//   submitLabel  — optional text for the submit button (the Queue popup uses it
//                    to say "Add to queue"). Defaults to "Start Scraping (All Pages)".
//   initialValues — optional prefill (used by the Progress Report's "Re-run failed ZIPs" button):
//                    { countryCode, countryName, productType, customQuery, town, zipCodes }
export default function SearchForm({
  onSubmit,
  disabled,
  initialSource,
  lockedMessage,
  mode = 'standard',
  submitLabel,
  initialValues,
  // Free guest preview (industry pages, logged-out visitor): Town and ZIP codes are
  // locked; clicking them calls onLockedFeature('city' | 'ZIP code') which opens the
  // "Contact our sales team" popup instead.
  guestPreview = false,
  onLockedFeature,
  // Guided layout (industry pages): numbered steps, example chips, plain-English
  // hints and a summary sentence. The quote-toggling query editor moves into a
  // collapsed "Advanced" section. Same state/validation/submit as the classic form.
  guided = false,
  examples = [],
  // Custom Query page only: the chosen section ('phone' | 'email' | 'mature',
  // see data/leadTypes.js). When set, the form also asks "How many leads do
  // you need?" and sends leadFocus + targetLeads with the search.
  leadFocus = null,
}) {
  const isCustomQuery = mode === 'custom_query';
  const init = initialValues || {};

  // --- Requested number of leads (Custom Query sections only) ---
  const [targetLeads, setTargetLeads] = useState(String(init.targetLeads || LEAD_COUNT_PRESETS[0]));
  const parsedTarget = parseInt(targetLeads, 10);
  const targetValid =
    !leadFocus || (Number.isFinite(parsedTarget) && parsedTarget >= 1 && parsedTarget <= MAX_TARGET_LEADS);

  // Defaults to "google" like before, unless the page told us to open on
  // "shopify_catalog" instead (e.g. arrived via the bottom CTA banner).
  // Custom Query mode ignores initialSource entirely — source is always
  // fixed to 'custom_query' there.
  const [source, setSource] = useState(
    isCustomQuery ? 'custom_query' : initialSource === 'shopify_catalog' ? 'shopify_catalog' : 'google'
  );

  // --- Country/Town fields, shared by every mode. ---
  const [countryCode, setCountryCode] = useState(init.countryCode || '+1');
  const [countryName, setCountryName] = useState(init.countryName || 'United States');
  const [town, setTown] = useState(init.town || '');

  // --- Optional ZIP-code batch (up to 10). Purely additive: leave this
  // empty and the search runs exactly like before, using Town above. Add
  // ZIP codes and the backend runs a separate search per ZIP instead. ---
  const [zipCodes, setZipCodes] = useState(Array.isArray(init.zipCodes) ? init.zipCodes : []);
  const [zipInput, setZipInput] = useState('');
  const [zipError, setZipError] = useState('');

  const addZipCode = () => {
    const value = zipInput.trim();
    if (!value) return;
    if (zipCodes.some((z) => z.toLowerCase() === value.toLowerCase())) {
      setZipError('That ZIP code is already added.');
      return;
    }
    if (zipCodes.length >= MAX_ZIP_CODES) {
      setZipError(`You can add up to ${MAX_ZIP_CODES} ZIP codes.`);
      return;
    }
    setZipCodes((prev) => [...prev, value]);
    setZipInput('');
    setZipError('');
  };

  const removeZipCode = (value) => {
    setZipCodes((prev) => prev.filter((z) => z !== value));
    setZipError('');
  };

  const handleZipKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addZipCode();
    }
  };

  // --- Niche field — 'standard' mode only. Sent to the backend as
  // `productType` either way — Google folds it into the search query,
  // Shopify Catalog uses it as the catalog product-type query). ---
  const [niche, setNiche] = useState(
    init.productType ? init.productType : initialValues && !isCustomQuery ? NICHE_NONE : SHOPIFY_NICHES[0]
  );

  // Actual value sent to the backend / used in previews: "None" means no
  // niche filter at all, so it collapses to ''. Shopify Catalog search
  // still needs a real niche (the backend uses it as the catalog's
  // product-type query), so "None" only works for Google search.
  const effectiveNiche = niche === NICHE_NONE ? '' : niche;

  // --- Search query field — 'custom_query' mode only. Sent to the backend
  // as `customQuery`. Not quoted/constrained the way Niche is — the user's
  // own free-text term, e.g. "dentist", "law firm near downtown". ---
  const [query, setQuery] = useState(init.customQuery || '');
  const trimmedQuery = query.trim();

  // --- "Search query" box. Read-only: the query is always built from the
  // fields above. The only thing the user can change here is whether a part
  // is wrapped in quotes (= must-have word) or not. ---
  const [quotes, setQuotes] = useState(DEFAULT_QUOTES);
  const [zipModalOpen, setZipModalOpen] = useState(false);
  const toggleQuote = (key) => setQuotes((q) => ({ ...q, [key]: !q[key] }));
  const quotesChanged = Object.keys(DEFAULT_QUOTES).some((k) => quotes[k] !== DEFAULT_QUOTES[k]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!countryCode.trim()) return;

    if (isCustomQuery) {
      if (!trimmedQuery || !targetValid) return;
      onSubmit({
        source: 'custom_query',
        customQuery: trimmedQuery,
        rawQuery: builtQuery,
        countryCode: countryCode.trim(),
        countryName: countryName.trim(),
        zipCode: town.trim(),
        zipCodes,
        ...(leadFocus ? { leadFocus, targetLeads: parsedTarget } : {}),
      });
      return;
    }

    // Shopify Catalog search requires a real niche; Google search is fine
    // with none (it just drops that part of the search query).
    if (source === 'shopify_catalog' && !effectiveNiche) return;

    if (source === 'shopify_catalog') {
      onSubmit({
        source: 'shopify_catalog',
        productType: effectiveNiche,
        countryCode: countryCode.trim(),
        countryName: countryName.trim(),
        zipCode: town.trim(),
        zipCodes,
      });
      return;
    }

    // Google source — now also scoped by niche, same as Shopify Catalog.
    onSubmit({
      source: 'google',
      rawQuery: builtQuery,
      productType: effectiveNiche,
      countryCode: countryCode.trim(),
      countryName: countryName.trim(),
      zipCode: town.trim(),
      zipCodes,
    });
  };

  // Parts of the Google / Custom Query search query, in order. Each one can
  // be wrapped in quotes by the user (click on it). A ZIP batch shows the
  // {ZIP} placeholder, which the backend swaps for each ZIP code.
  const queryParts = [
    { key: 'country', text: countryName.trim() },
    !isCustomQuery && { key: 'shopify', text: 'powered by shopify' },
    !isCustomQuery && { key: 'niche', text: effectiveNiche.trim() },
    isCustomQuery && { key: 'query', text: trimmedQuery },
    { key: 'town', text: zipCodes.length > 0 ? ZIP_TOKEN : town.trim() },
  ]
    .filter((p) => p && p.text)
    .map((p) => ({
      ...p,
      quoted: !!quotes[p.key],
      full: quotes[p.key] ? `"${p.text}"` : p.text,
      label: p.text === ZIP_TOKEN ? `ZIP × ${zipCodes.length}` : p.text,
    }));

  // Exact text that gets searched (sent as rawQuery).
  const builtQuery = queryParts.map((p) => p.full).join(' ');

  const catalogScopeParts = [
    countryName.trim() || 'any country',
    zipCodes.length > 0 ? `— ${zipCodes.length} ZIP codes (batch)` : town.trim() && `— ${town.trim()}`,
  ].filter(Boolean);

  const handleZipModalSave = (list) => {
    setZipCodes(list);
    setZipError('');
    setZipModalOpen(false);
  };

  const submitDisabled = isCustomQuery
    ? disabled || !countryCode.trim() || !trimmedQuery || !targetValid
    : disabled || !countryCode.trim() || (source === 'shopify_catalog' && !effectiveNiche);

  // ---------------------------------------------------------------------
  // Guided layout (custom-query mode only)
  // ---------------------------------------------------------------------
  if (guided && isCustomQuery) {
    const step1Done = !!trimmedQuery;
    const step2Done = !!countryCode.trim();
    const submitText = disabled
      ? lockedMessage || 'Scraping…'
      : submitLabel || (guestPreview ? 'Get my free sample leads' : 'Start Scraping (All Pages)');

    const Num = ({ n, done }) => (
      <span className={`sf-num${done ? ' sf-num-done' : ''}`} aria-hidden="true">
        {done ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
        ) : n}
      </span>
    );

    return (
      <form className="search-form sf-guided" onSubmit={handleSubmit}>
        <div className="sf-intro">
          <span className="sf-intro-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
          </span>
          <p>
            <strong>3 quick steps.</strong> Fill in steps 1 and 2, then press the button at the bottom.
            Step 3 is optional.
          </p>
        </div>

        {/* STEP 1 — what */}
        <div className={`sf-step${step1Done ? ' sf-step-done' : ''}`}>
          <header className="sf-step-head">
            <Num n={1} done={step1Done} />
            <div className="sf-step-title">
              <h4>What kind of business do you want leads for?</h4>
              <p>Type one business type, for example &quot;dentist&quot; or &quot;law firm&quot;.</p>
            </div>
            <span className="sf-tag sf-tag-req">Required</span>
          </header>
          <div className="field">
            <label htmlFor="customQuery" className="sf-sr">Search query</label>
            <input
              id="customQuery"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type here, e.g. dentist"
              disabled={disabled}
              maxLength={150}
              autoComplete="off"
            />
          </div>
          {examples.length > 0 && (
            <div className="sf-examples">
              <span>Quick pick:</span>
              {examples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className={`sf-example${trimmedQuery.toLowerCase() === ex.toLowerCase() ? ' sf-example-on' : ''}`}
                  onClick={() => setQuery(ex)}
                  disabled={disabled}
                >
                  {ex}
                </button>
              ))}
            </div>
          )}
          <p className="sf-hint">Keep it short and simple. We search Google for exactly what you type.</p>
        </div>

        {/* STEP 2 — where */}
        <div className={`sf-step${step2Done ? ' sf-step-done' : ''}`}>
          <header className="sf-step-head">
            <Num n={2} done={step2Done} />
            <div className="sf-step-title">
              <h4>Where should we look?</h4>
              <p>Choose a country. Add a town too if you want one specific city.</p>
            </div>
            <span className="sf-tag sf-tag-req">Required</span>
          </header>
          <div className="sf-grid-2">
            <div className="field">
              <label htmlFor="countryCode">Country</label>
              <CountrySelect
                id="countryCode"
                value={{ countryCode, countryName }}
                onChange={({ countryCode: code, countryName: name }) => {
                  setCountryCode(code);
                  setCountryName(name);
                  setTown('');
                  setZipCodes([]);
                  setZipInput('');
                  setZipError('');
                }}
                disabled={disabled}
                countries={CATALOG_COUNTRIES}
              />
            </div>
            <div className="field">
              <label htmlFor="town">
                Town <span className="sf-opt">(optional)</span>
                {guestPreview && <span className="lock-badge">&#128274; Activated accounts</span>}
              </label>
              <div className={guestPreview ? 'locked-wrap' : undefined}>
                <TownSelect
                  id="town"
                  countryName={countryName}
                  value={town}
                  onChange={(v) => setTown(v)}
                  disabled={disabled || guestPreview}
                />
                {guestPreview && (
                  <button
                    type="button"
                    className="locked-overlay"
                    onClick={() => onLockedFeature?.('city')}
                    aria-label="City search is available on activated accounts. Contact our sales team."
                  />
                )}
              </div>
            </div>
          </div>
          {guestPreview ? (
            <p className="sf-hint">
              The free preview searches the whole country.{' '}
              <button type="button" className="sf-link" onClick={() => onLockedFeature?.('city')}>Unlock town search</button>
            </p>
          ) : (
            <p className="sf-hint">Leave Town empty to search the whole country.</p>
          )}
        </div>

        {/* STEP 3 — zip codes */}
        <div className="sf-step sf-step-optional">
          <header className="sf-step-head">
            <Num n={3} done={zipCodes.length > 0} />
            <div className="sf-step-title">
              <h4>Want to target specific ZIP codes?</h4>
              <p>Add up to {MAX_ZIP_CODES} ZIP codes to search each area separately.</p>
            </div>
            <span className="sf-tag">{guestPreview ? '\u{1F512} Activated accounts' : 'Optional'}</span>
          </header>
          <div className="field">
            <label htmlFor="zipCodes" className="sf-sr">ZIP codes</label>
            <div className={guestPreview ? 'locked-wrap' : undefined}>
              <div className="zip-chip-input">
                <input
                  id="zipCodes"
                  type="text"
                  value={zipInput}
                  onChange={(e) => setZipInput(e.target.value)}
                  onKeyDown={handleZipKeyDown}
                  placeholder="Type a ZIP code, e.g. 10001, then press Add"
                  disabled={disabled || guestPreview || zipCodes.length >= MAX_ZIP_CODES}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-compact"
                  onClick={addZipCode}
                  disabled={disabled || guestPreview || !zipInput.trim() || zipCodes.length >= MAX_ZIP_CODES}
                >
                  Add
                </button>
              </div>
              {guestPreview && (
                <button
                  type="button"
                  className="locked-overlay"
                  onClick={() => onLockedFeature?.('ZIP code')}
                  aria-label="ZIP code search is available on activated accounts. Contact our sales team."
                />
              )}
            </div>
            {zipCodes.length > 0 && (
              <div className="zip-chip-list">
                {zipCodes.map((zip) => (
                  <span key={zip} className="zip-chip">
                    {zip}
                    <button type="button" className="zip-chip-remove" onClick={() => removeZipCode(zip)} disabled={disabled} aria-label={`Remove ${zip}`}>×</button>
                  </span>
                ))}
              </div>
            )}
            {zipError && <p className="field-hint field-hint-warn">{zipError}</p>}
          </div>
          <p className="sf-hint">
            {zipCodes.length > 0
              ? `We will run ${zipCodes.length} separate search${zipCodes.length > 1 ? 'es' : ''} (one per ZIP code) and combine the results without duplicates.`
              : guestPreview
                ? <>Not needed for the free preview. <button type="button" className="sf-link" onClick={() => onLockedFeature?.('ZIP code')}>Unlock ZIP search</button></>
                : 'Skip this if you do not need it. We will do one search using the fields above.'}
          </p>
        </div>

        {/* Summary in plain English */}
        <div className={`sf-summary${step1Done ? ' sf-summary-ready' : ''}`} aria-live="polite">
          <span className="sf-summary-label">Your search</span>
          {step1Done ? (
            <p>
              We will look for <strong>{trimmedQuery}</strong> in <strong>{countryName || 'any country'}</strong>
              {zipCodes.length > 0
                ? <> across <strong>{zipCodes.length} ZIP code{zipCodes.length > 1 ? 's' : ''}</strong></>
                : town.trim() ? <>, in <strong>{town.trim()}</strong></> : null}
              {'.'}
            </p>
          ) : (
            <p>Complete step 1 and your search will appear here.</p>
          )}
        </div>

        {/* Advanced: the quote editor, collapsed by default */}
        <details className="sf-advanced">
          <summary>Advanced options (not needed for most searches)</summary>
          <div className="query-editor">
            <div className="query-preview query-preview-editable">
              <span className="query-preview-label">Google search:</span>
              <div className="query-parts">
                {queryParts.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className={`query-part${p.quoted ? ' query-part-quoted' : ''}`}
                    onClick={() => toggleQuote(p.key)}
                    disabled={disabled}
                    title={p.quoted ? 'Click to remove quotes' : 'Click to add quotes (must-have)'}
                    aria-pressed={p.quoted}
                  >
                    {p.quoted ? `"${p.label}"` : p.label}
                  </button>
                ))}
              </div>
              {quotesChanged && (
                <button type="button" className="query-reset-btn" onClick={() => setQuotes(DEFAULT_QUOTES)} disabled={disabled}>
                  ↺ Reset
                </button>
              )}
            </div>
            {zipCodes.length > 0 && (
              <button type="button" className="zip-token-chip" onClick={() => setZipModalOpen(true)} disabled={disabled}>
                ZIP × {zipCodes.length}
                <span className="zip-token-chip-edit">✎ Edit ZIP codes</span>
              </button>
            )}
            <p className="sf-hint">
              This is the exact text we search on Google. Click a part to put it in quotes (&quot;…&quot;),
              which means the words must appear in the results.
            </p>
          </div>
        </details>

        <ZipEditModal
          open={zipModalOpen}
          zipCodes={zipCodes}
          maxZips={MAX_ZIP_CODES}
          onSave={handleZipModalSave}
          onClose={() => setZipModalOpen(false)}
        />

        <div className="sf-submit">
          <button type="submit" className="btn btn-primary btn-block" disabled={submitDisabled}>
            {submitText}
          </button>
          {!disabled && !step1Done && (
            <p className="sf-submit-note">Type what you are looking for in step 1 to continue.</p>
          )}
          {!disabled && step1Done && guestPreview && (
            <p className="sf-submit-note sf-submit-note-ok">You will see up to 3 free sample leads with phone and email. No signup needed.</p>
          )}
        </div>
      </form>
    );
  }

  return (
    <form className="search-form" onSubmit={handleSubmit}>
      {isCustomQuery && leadFocus && (
        <div className={`lt-count lt-count-${leadFocus}`}>
          <label htmlFor="targetLeads">How many leads do you need?</label>
          <div className="lt-count-row">
            {LEAD_COUNT_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                className={`lt-count-chip${parsedTarget === n ? ' lt-count-chip-on' : ''}`}
                onClick={() => setTargetLeads(String(n))}
                disabled={disabled}
                aria-pressed={parsedTarget === n}
              >
                {n}
              </button>
            ))}
            <span className="lt-count-or" aria-hidden="true">or</span>
            <div className={`lt-stepper${targetValid ? '' : ' lt-stepper-invalid'}`}>
              <button
                type="button"
                className="lt-stepper-btn"
                onClick={() => setTargetLeads(String(Math.max(1, (parsedTarget || 1) - 1)))}
                disabled={disabled || !(parsedTarget > 1)}
                aria-label="One lead less"
              >
                −
              </button>
              <input
                id="targetLeads"
                className="lt-stepper-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={targetLeads}
                onChange={(e) => setTargetLeads(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={() => {
                  if (!targetLeads) setTargetLeads(String(LEAD_COUNT_PRESETS[0]));
                  else if (parsedTarget > MAX_TARGET_LEADS) setTargetLeads(String(MAX_TARGET_LEADS));
                }}
                disabled={disabled}
                aria-describedby="targetLeadsHint"
              />
              <span className="lt-stepper-unit">leads</span>
              <button
                type="button"
                className="lt-stepper-btn"
                onClick={() => setTargetLeads(String(Math.min(MAX_TARGET_LEADS, (parsedTarget || 0) + 1)))}
                disabled={disabled || parsedTarget >= MAX_TARGET_LEADS}
                aria-label="One lead more"
              >
                +
              </button>
            </div>
          </div>
          <p id="targetLeadsHint" className={`field-hint${targetValid ? '' : ' field-hint-warn'}`}>
            {targetValid
              ? `We stop as soon as ${parsedTarget} matching lead${parsedTarget === 1 ? ' is' : 's are'} found.`
              : `Enter a number from 1 to ${MAX_TARGET_LEADS}.`}
          </p>
        </div>
      )}

      {!isCustomQuery && (
        <div className="source-toggle" role="tablist" aria-label="Search via">
          <button
            type="button"
            className={`source-toggle-btn${source === 'google' ? ' active' : ''}`}
            onClick={() => setSource('google')}
            disabled={disabled}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
            Search by Google
          </button>
          <button
            type="button"
            className={`source-toggle-btn${source === 'shopify_catalog' ? ' active' : ''}`}
            onClick={() => setSource('shopify_catalog')}
            disabled={disabled}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 2l1.5 4h9L18 2" />
              <path d="M3.5 8h17l-1.6 12a2 2 0 01-2 1.8H7.1a2 2 0 01-2-1.8L3.5 8z" />
              <path d="M9 12a3 3 0 006 0" />
            </svg>
            Search by Shopify Catalog
          </button>
        </div>
      )}

      <div className="search-form-fields">
        <div className="field">
          {isCustomQuery ? (
            <>
              <label htmlFor="customQuery">{leadFocus ? 'What kind of business?' : 'Search query'}</label>
              <input
                id="customQuery"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                }}
                placeholder='e.g. "dentist", "law firm", "real estate agent", "coffee shop"'
                disabled={disabled}
                maxLength={150}
              />
              <p className="field-hint">
                Any kind of business, not only Shopify stores. We search Google for exactly what you type, in the
                country/town below.
              </p>
            </>
          ) : (
            <>
              <label htmlFor="niche">Shopify Niche</label>
              <NicheSelect
                categories={NICHE_CATEGORIES_WITH_NONE}
                value={niche}
                onChange={(v) => {
                  setNiche(v);
                }}
                disabled={disabled}
              />
              {source === 'shopify_catalog' && niche === NICHE_NONE && (
                <p className="field-hint field-hint-warn">
                  Shopify Catalog search needs a niche — pick one above, or switch to "Search by Google" to search with no niche filter.
                </p>
              )}
            </>
          )}
        </div>
      </div>

      <div className="search-form-fields">
        <div className="field">
          <label htmlFor="countryCode">Country</label>
          <CountrySelect
            id="countryCode"
            value={{ countryCode, countryName }}
            onChange={({ countryCode: code, countryName: name }) => {
              setCountryCode(code);
              setCountryName(name);
              setTown(''); // town list depends on country, so clear any stale value
              setZipCodes([]);
              setZipInput('');
              setZipError('');
            }}
            disabled={disabled}
            countries={source === 'shopify_catalog' || isCustomQuery ? CATALOG_COUNTRIES : undefined}
          />
        </div>

        <div className="field">
          <label htmlFor="town">
            Town
            {guestPreview && <span className="lock-badge">&#128274; Activated accounts</span>}
          </label>
          <div className={guestPreview ? 'locked-wrap' : undefined}>
            <TownSelect
              id="town"
              countryName={countryName}
              value={town}
              onChange={(v) => {
                setTown(v);
              }}
              disabled={disabled || guestPreview}
            />
            {guestPreview && (
              <button
                type="button"
                className="locked-overlay"
                onClick={() => onLockedFeature?.('city')}
                aria-label="City search is available on activated accounts. Contact our sales team."
              />
            )}
          </div>
        </div>
      </div>

      <div className="search-form-fields">
        <div className="field">
          <label htmlFor="zipCodes">
            ZIP Codes (optional up to {MAX_ZIP_CODES}, for a batch search)
            {guestPreview && <span className="lock-badge">&#128274; Activated accounts</span>}
          </label>
          <div className={guestPreview ? 'locked-wrap' : undefined}>
          <div className="zip-chip-input">
            <input
              id="zipCodes"
              type="text"
              value={zipInput}
              onChange={(e) => setZipInput(e.target.value)}
              onKeyDown={handleZipKeyDown}
              placeholder="Enter ZIP code…"
              disabled={disabled || guestPreview || zipCodes.length >= MAX_ZIP_CODES}
            />
            <button
              type="button"
              className="btn btn-primary btn-compact"
              onClick={addZipCode}
              disabled={disabled || guestPreview || !zipInput.trim() || zipCodes.length >= MAX_ZIP_CODES}
            >
              Add
            </button>
          </div>
          {guestPreview && (
            <button
              type="button"
              className="locked-overlay"
              onClick={() => onLockedFeature?.('ZIP code')}
              aria-label="ZIP code search is available on activated accounts. Contact our sales team."
            />
          )}
          </div>
          {zipCodes.length > 0 && (
            <div className="zip-chip-list">
              {zipCodes.map((zip) => (
                <span key={zip} className="zip-chip">
                  {zip}
                  <button
                    type="button"
                    className="zip-chip-remove"
                    onClick={() => removeZipCode(zip)}
                    disabled={disabled}
                    aria-label={`Remove ${zip}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          {zipError && <p className="field-hint field-hint-warn">{zipError}</p>}
          <p className="field-hint">
            {zipCodes.length > 0
              ? `Batch mode: a separate search will run for each of these ${zipCodes.length} ZIP code${zipCodes.length > 1 ? 's' : ''}, results combined and de-duplicated.`
              : 'Leave empty to search once using the Town field above (or no location filter at all).'}
          </p>
        </div>
      </div>

      {isCustomQuery || source === 'google' ? (
        <div className="query-editor">
          <div className="query-preview query-preview-editable">
            <span className="query-preview-label">Search query:</span>
            <div className="query-parts">
              {queryParts.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`query-part${p.quoted ? ' query-part-quoted' : ''}`}
                  onClick={() => toggleQuote(p.key)}
                  disabled={disabled}
                  title={p.quoted ? 'Click to remove quotes' : 'Click to add quotes (must-have)'}
                  aria-pressed={p.quoted}
                >
                  {p.quoted ? `"${p.label}"` : p.label}
                </button>
              ))}
            </div>
            {quotesChanged && (
              <button
                type="button"
                className="query-reset-btn"
                onClick={() => setQuotes(DEFAULT_QUOTES)}
                disabled={disabled}
                title="Go back to the default quotes"
              >
                ↺ Reset
              </button>
            )}
          </div>
          {zipCodes.length > 0 && (
            <button
              type="button"
              className="zip-token-chip"
              onClick={() => setZipModalOpen(true)}
              disabled={disabled}
              title="Click to view and edit all your ZIP codes"
            >
              ZIP × {zipCodes.length}
              <span className="zip-token-chip-edit">✎ Edit ZIP codes</span>
            </button>
          )}
          <p className="field-hint">
            Click any part of the query to add or remove quotes (&quot;…&quot;) — a quoted part must appear in the
            results. To change Country, Niche, Town or ZIP codes, use the fields above.
            {zipCodes.length > 0 ? ` ZIP × ${zipCodes.length} = each of your ${zipCodes.length} ZIP codes.` : ''}
          </p>
        </div>
      ) : (
        effectiveNiche && (
          <div className="query-preview">
            <span className="query-preview-label">Search scope:</span>
            <span className="query-preview-value">
              "{effectiveNiche}" — Shopify Global Catalog, {catalogScopeParts.join(' ')}
            </span>
          </div>
        )
      )}

      <ZipEditModal
        open={zipModalOpen}
        zipCodes={zipCodes}
        maxZips={MAX_ZIP_CODES}
        onSave={handleZipModalSave}
        onClose={() => setZipModalOpen(false)}
      />

      <button type="submit" className="btn btn-primary btn-block btn-compact" disabled={submitDisabled}>
        {disabled ? lockedMessage || 'Scraping…' : submitLabel || 'Start Scraping (All Pages)'}
      </button>
    </form>
  );
}