import React, { useEffect, useMemo, useRef, useState } from 'react';

/**
 * Custom-styled dropdown for picking a Shopify niche. Replaces the native
 * <select> (whose popup can't be styled and looks inconsistent across
 * browsers/OSes) with an app-themed button + list, matching CountrySelect.
 *
 * - `categories`: array of { category: string, items: string[] }. Items are
 *   grouped under a heading (e.g. "Footwear" -> Sneakers, Boots, Sandals...)
 *   so it's clear which broad group a niche belongs to.
 * - A search box at the top of the panel filters items (and, if the
 *   category name itself matches, keeps all of that category's items).
 * - If nothing in the list matches what the user typed, they can still use
 *   their own text as the niche (the backend accepts any free-text niche
 *   string, it isn't limited to this list).
 *
 * Labels are sanitized (via cleanNicheLabel) to strip "&" and apostrophes
 * (straight ' and curly '/') so neither shows up in the dropdown, and so
 * searching works regardless of whether the user types them (e.g. "mens"
 * now matches "Men's Clothing" -> "Mens Clothing").
 */

function cleanNicheLabel(str) {
  return String(str)
    .replace(/&/g, ' ')       // drop ampersand
    .replace(/['''`]/g, '')   // drop straight/curly apostrophes and backticks
    .replace(/\s+/g, ' ')     // collapse leftover double spaces
    .trim();
}

export default function NicheSelect({ categories, value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);

  // Sanitized copy of the incoming categories: every category name and
  // item label has "&" and apostrophes stripped, and duplicate items that
  // become identical after cleaning are collapsed (per category).
  const cleanCategories = useMemo(() => {
    return (categories || []).map((group) => {
      const seen = new Set();
      const items = [];
      for (const raw of group.items) {
        const cleaned = cleanNicheLabel(raw);
        if (cleaned && !seen.has(cleaned)) {
          seen.add(cleaned);
          items.push(cleaned);
        }
      }
      return { category: cleanNicheLabel(group.category), items };
    });
  }, [categories]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // True for the render(s) right after the panel opens — used below to
  // force the list to the very top exactly once, ignoring any stale
  // `highlighted` index left over from the last time it was open (e.g. if
  // the user had previously navigated/selected something far down the
  // list — without this flag the panel could briefly render scrolled to
  // that old position before the reset below caught up, which looked
  // like "opening from the Specialty Niche section" instead of General).
  const justOpenedRef = useRef(false);

  useEffect(() => {
    if (open) {
      justOpenedRef.current = true;
      setQuery('');
      setHighlighted(0);
      // Focus the search box as soon as the panel opens. `preventScroll`
      // stops the browser from also jumping the *page* to keep the input
      // in view.
      requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
    }
  }, [open]);

  const normalizedQuery = cleanNicheLabel(query).toLowerCase();

  // Filter: if the category name itself matches, show all its items;
  // otherwise show only the items within it that match.
  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return cleanCategories;
    return cleanCategories
      .map((group) => {
        const categoryMatches = group.category.toLowerCase().includes(normalizedQuery);
        const items = categoryMatches
          ? group.items
          : group.items.filter((item) => item.toLowerCase().includes(normalizedQuery));
        return { category: group.category, items };
      })
      .filter((group) => group.items.length > 0);
  }, [cleanCategories, normalizedQuery]);

  const hasExactMatch = useMemo(() => {
    if (!normalizedQuery) return true;
    return cleanCategories.some((group) => group.items.some((item) => item.toLowerCase() === normalizedQuery));
  }, [cleanCategories, normalizedQuery]);

  const showCustomOption = normalizedQuery.length > 0 && !hasExactMatch;

  // Flat, ordered list of everything currently selectable (used for
  // keyboard up/down navigation across category groups).
  const flatVisible = useMemo(() => {
    const flat = filteredGroups.flatMap((group) => group.items);
    // Custom option renders first in the list (right under the search box),
    // so it must also come first here — this array's order drives both
    // arrow-key highlighting and which item Enter selects.
    if (showCustomOption) flat.unshift(cleanNicheLabel(query));
    return flat;
  }, [filteredGroups, showCustomOption, query]);

  useEffect(() => {
    setHighlighted(0);
  }, [normalizedQuery]);

  // Only true right after an ↑/↓ key-press. Hovering the mouse over items
  // (including the synthetic hover events some browsers fire on elements
  // that scroll underneath a stationary cursor — e.g. while clicking a
  // scrollbar's down-arrow) also updates `highlighted` for its hover
  // style, but must NOT force a scroll — otherwise the user's own manual
  // scrolling gets fought and snapped back, which looked like the list
  // "always redirecting back to Specialty Niche" when scrolling down.
  const keyboardNavRef = useRef(false);

  useEffect(() => {
    if (open && listRef.current) {
      if (justOpenedRef.current) {
        // First paint after opening: always land on the very top of the
        // list (the General/None group), no matter what was highlighted
        // or selected before. Consumes the flag so normal arrow-key
        // navigation (below) scrolls normally afterwards.
        listRef.current.scrollTop = 0;
        justOpenedRef.current = false;
      } else if (keyboardNavRef.current) {
        const activeEl = listRef.current.querySelector('[data-active="true"]');
        if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
        keyboardNavRef.current = false;
      }
      // Otherwise `highlighted` changed because of mouse hover — leave
      // the user's current scroll position alone.
    }
  }, [open, highlighted]);

  const selectOption = (option) => {
    onChange(option);
    setOpen(false);
  };

  const handleTriggerKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      keyboardNavRef.current = true;
      setHighlighted((h) => Math.min(h + 1, flatVisible.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      keyboardNavRef.current = true;
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatVisible[highlighted] !== undefined) selectOption(flatVisible[highlighted]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  let runningIndex = -1;

  return (
    <div className={`niche-select${disabled ? ' disabled' : ''}`} ref={wrapperRef}>
      <button
        type="button"
        id="niche"
        className="niche-select-trigger"
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleTriggerKeyDown}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span>{value}</span>
        <svg
          className={`niche-select-chevron${open ? ' open' : ''}`}
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M3 5.5L7 9.5L11 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="niche-select-panel">
          <div className="niche-select-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
              <path d="M21 21L16.5 16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              type="text"
              placeholder="Search or type your own niche (e.g. shoes, furniture, coffee)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              autoComplete="off"
              spellCheck="false"
            />
          </div>

          {/* Live echo of what's typed. Kept even though the input itself
              now always renders visible text — this is a second, always-on
              confirmation that what you're typing is being received, so a
              custom/manual niche is obviously usable even before you scroll
              to (or notice) the "Use ... as niche" row below. */}
          {query.trim() && (
            <div className="niche-select-typing-hint">
              Typing: <strong>{query}</strong>
            </div>
          )}

          <ul className="niche-select-list" role="listbox" ref={listRef}>
            {showCustomOption &&
              (() => {
                runningIndex += 1;
                const isActive = runningIndex === highlighted;
                const custom = cleanNicheLabel(query);
                return (
                  <li className="niche-select-group" role="presentation">
                    <ul role="group">
                      <li
                        role="option"
                        data-active={isActive ? 'true' : undefined}
                        className={`niche-select-custom${isActive ? ' active' : ''}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectOption(custom)}
                        onMouseEnter={() => setHighlighted(runningIndex)}
                      >
                        + Use "{custom}" as your niche
                      </li>
                    </ul>
                  </li>
                );
              })()}

            {filteredGroups.map((group) => (
              <li key={group.category} className="niche-select-group" role="presentation">
                <div className="niche-select-group-label">{group.category}</div>
                <ul role="group">
                  {group.items.map((item) => {
                    runningIndex += 1;
                    const isActive = runningIndex === highlighted;
                    return (
                      <li
                        key={item}
                        role="option"
                        aria-selected={item === value}
                        data-active={isActive ? 'true' : undefined}
                        className={`${isActive ? 'active' : ''}${item === value ? ' selected' : ''}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectOption(item)}
                        onMouseEnter={() => setHighlighted(runningIndex)}
                      >
                        {item}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}

            {filteredGroups.length === 0 && !showCustomOption && (
              <li className="niche-select-empty" role="presentation">
                No matching niches. Keep typing to use your own niche text.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}