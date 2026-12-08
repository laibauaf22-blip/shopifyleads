import React, { useState } from 'react';
import CountrySelect from './CountrySelect.jsx';
import TownSelect from './TownSelect.jsx';

// Same ZIP-batch UX as SearchForm.jsx (Country/Town shared fields, up to
// 10 ZIP codes for a batch search) — duplicated here on purpose rather
// than imported, so this page's form can evolve independently without
// risking a change here breaking the existing Shopify search form, or
// vice versa.
export default function CustomSearchForm({ onSubmit, disabled, lockedMessage }) {
  const [countryCode, setCountryCode] = useState('+1');
  const [countryName, setCountryName] = useState('United States');
  const [town, setTown] = useState('');
  const [query, setQuery] = useState('');

  const MAX_ZIP_CODES = 50;
  const [zipCodes, setZipCodes] = useState([]);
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

  const trimmedQuery = query.trim();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!countryCode.trim() || !trimmedQuery) return;

    onSubmit({
      source: 'custom_query',
      customQuery: trimmedQuery,
      countryCode: countryCode.trim(),
      countryName: countryName.trim(),
      zipCode: town.trim(),
      zipCodes,
    });
  };

  const previewParts = [
    countryName.trim() && `"${countryName.trim()}"`,
    trimmedQuery,
    zipCodes.length > 0 ? `"<ZIP>" × ${zipCodes.length}` : town.trim() && `"${town.trim()}"`,
  ].filter(Boolean);

  const submitDisabled = disabled || !countryCode.trim() || !trimmedQuery;

  return (
    <form className="search-form" onSubmit={handleSubmit}>
      <div className="search-form-fields">
        <div className="field">
          <label htmlFor="customQuery">Search query</label>
          <input
            id="customQuery"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='e.g. "dentist", "law firm", "coffee shop"'
            disabled={disabled}
            maxLength={150}
          />
          <p className="field-hint">
            Not limited to Shopify stores — this searches Google for whatever you type, scoped to the
            country/town below.
          </p>
        </div>
      </div>

      <div className="search-form-fields">
        <div className="field">
          <label htmlFor="customQueryCountryCode">Country</label>
          <CountrySelect
            id="customQueryCountryCode"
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
          />
        </div>

        <div className="field">
          <label htmlFor="customQueryTown">Town</label>
          <TownSelect
            id="customQueryTown"
            countryName={countryName}
            value={town}
            onChange={setTown}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="search-form-fields">
        <div className="field">
          <label htmlFor="customQueryZipCodes">ZIP Codes (optional up to {MAX_ZIP_CODES}, for a batch search)</label>
          <div className="zip-chip-input">
            <input
              id="customQueryZipCodes"
              type="text"
              value={zipInput}
              onChange={(e) => setZipInput(e.target.value)}
              onKeyDown={handleZipKeyDown}
              placeholder="Enter ZIP code…"
              disabled={disabled || zipCodes.length >= MAX_ZIP_CODES}
            />
            <button
              type="button"
              className="btn btn-primary btn-compact"
              onClick={addZipCode}
              disabled={disabled || !zipInput.trim() || zipCodes.length >= MAX_ZIP_CODES}
            >
              Add
            </button>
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

      {previewParts.length > 0 && (
        <div className="query-preview">
          <span className="query-preview-label">Search query:</span>
          <span className="query-preview-value">{previewParts.join(' ')}</span>
        </div>
      )}

      <button type="submit" className="btn btn-primary btn-block btn-compact" disabled={submitDisabled}>
        {disabled ? lockedMessage || 'Scraping…' : 'Start Scraping (All Pages)'}
      </button>
    </form>
  );
}