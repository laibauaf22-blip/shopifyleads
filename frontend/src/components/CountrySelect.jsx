import React, { useEffect, useRef, useState } from 'react';
import { COUNTRIES } from '../data/countries';
import { getFlagUrl } from '../utils/flags';

/**
 * Searchable country dropdown. Typing filters the list by either the
 * country name ("United Kingdom") or the dial code ("+44"). Selecting an
 * option reports both back via onChange({ countryCode, countryName }).
 *
 * `countries` is optional and defaults to the standard Google-search country
 * list (data/countries.js). SearchForm.jsx passes a different, much larger
 * list (data/catalogCountries.js) when source === 'shopify_catalog', so the
 * two search modes can offer different country sets without touching each
 * other's behaviour.
 *
 * Flags are rendered as real <img> icons (flagcdn.com) rather than emoji —
 * emoji flags show up as plain "US"/"GB" text on Windows Chrome/Edge since
 * Windows has no built-in color flag-emoji font, so an image is what
 * actually shows a flag for every user regardless of OS.
 */
function formatOptionText(country) {
  return `${country.name} (${country.code})`;
}

export default function CountrySelect({
  value,
  onChange,
  disabled,
  id = 'countryCode',
  countries = COUNTRIES,
}) {
  const [query, setQuery] = useState(
    value?.countryName ? formatOptionText({ name: value.countryName, code: value.countryCode }) : ''
  );
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef(null);

  // Keep the visible text in sync if the parent changes the selected value
  // externally (e.g. resetting the field) — mirrors TownSelect.jsx's pattern.
  useEffect(() => {
    setQuery(
      value?.countryName ? formatOptionText({ name: value.countryName, code: value.countryCode }) : ''
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.countryName, value?.countryCode]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const matches = normalizedQuery
    ? countries.filter(
        (c) =>
          c.name.toLowerCase().includes(normalizedQuery) ||
          c.code.includes(normalizedQuery.replace(/^\+?/, '+'))
      )
    : countries;

  const selectOption = (country) => {
    setQuery(formatOptionText(country));
    setOpen(false);
    onChange({ countryCode: country.code, countryName: country.name });
  };

  const handleInputChange = (e) => {
    const v = e.target.value;
    setQuery(v);
    setOpen(true);
    setHighlighted(0);
    // While the user is typing, keep countryCode in sync for validation
    // purposes even before they pick an exact match from the list.
    const directCodeMatch = v.trim().match(/^\+\d{1,4}$/);
    onChange({ countryCode: directCodeMatch ? v.trim() : '', countryName: '' });
  };

  const handleKeyDown = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((h) => Math.min(h + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (matches[highlighted]) selectOption(matches[highlighted]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const selectedFlagUrl = value?.countryName ? getFlagUrl(value.countryName) : '';

  return (
    <div className="country-select" ref={wrapperRef}>
      <div className={`country-select-input-wrap${selectedFlagUrl ? ' has-flag' : ''}`}>
        {selectedFlagUrl && (
          <img className="country-select-selected-flag" src={selectedFlagUrl} alt="" />
        )}
        <input
          id={id}
          type="text"
          placeholder="Search country or code, e.g. United Kingdom or +44"
          value={query}
          onChange={handleInputChange}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          autoComplete="off"
          required
        />
      </div>
      {open && matches.length > 0 && (
        <ul className="country-select-list" role="listbox">
          {matches.map((c, i) => (
            <li
              key={`${c.name}-${c.code}`}
              role="option"
              className={i === highlighted ? 'active' : ''}
              onMouseDown={(e) => e.preventDefault()} // keep input focus so click registers before blur
              onClick={() => selectOption(c)}
              onMouseEnter={() => setHighlighted(i)}
            >
              <img className="country-flag" src={getFlagUrl(c.name)} alt="" loading="lazy" />
              <span className="country-name">{c.name}</span>
              <span className="country-code">{c.code}</span>
            </li>
          ))}
        </ul>
      )}
      {open && matches.length === 0 && (
        <ul className="country-select-list">
          <li className="no-match">No matching country or code</li>
        </ul>
      )}
    </div>
  );
}