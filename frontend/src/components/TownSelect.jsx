import React, { useEffect, useRef, useState } from 'react';
import { TOWNS } from '../data/towns';

/**
 * Searchable town dropdown, scoped to the currently selected country's
 * NAME (e.g. only Canada towns show when "Canada" is selected). Keyed by
 * name rather than calling code because multiple countries can share a
 * calling code (US and Canada both use +1) — keying by code would mix
 * their town lists together. Mirrors CountrySelect.jsx's UX. Selecting/
 * clearing reports back via onChange(town).
 */
export default function TownSelect({ countryName, value, onChange, disabled, id = 'town' }) {
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef(null);

  const townList = TOWNS[countryName] || [];

  // Keep the input in sync if the parent clears/changes the value externally
  // (e.g. when the user switches country and the previously typed town no
  // longer applies).
  useEffect(() => {
    setQuery(value || '');
  }, [value]);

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
    ? townList.filter((t) => t.toLowerCase().includes(normalizedQuery))
    : townList;

  const selectOption = (town) => {
    setQuery(town);
    setOpen(false);
    onChange(town);
  };

  const handleInputChange = (e) => {
    const v = e.target.value;
    setQuery(v);
    setOpen(true);
    setHighlighted(0);
    onChange(v); // allow free typing too, in case a town isn't in the list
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

  const placeholder = countryName
    ? `Search town, e.g. ${townList[0] || '...'}`
    : 'Select a country first';

  return (
    <div className="country-select" ref={wrapperRef}>
      <input
        id={id}
        type="text"
        placeholder={placeholder}
        value={query}
        onChange={handleInputChange}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        disabled={disabled || !countryName}
        autoComplete="off"
      />
      {open && matches.length > 0 && (
        <ul className="country-select-list" role="listbox">
          {matches.map((t, i) => (
            <li
              key={t}
              role="option"
              className={i === highlighted ? 'active' : ''}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectOption(t)}
              onMouseEnter={() => setHighlighted(i)}
            >
              <span className="country-name">{t}</span>
            </li>
          ))}
        </ul>
      )}
      {open && normalizedQuery && matches.length === 0 && (
        <ul className="country-select-list">
          <li className="no-match">No matching town, will still be used as typed</li>
        </ul>
      )}
    </div>
  );
}