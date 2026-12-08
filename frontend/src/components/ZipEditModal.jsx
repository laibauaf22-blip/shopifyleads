import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MAX_ZIP_LENGTH = 20; // same limit the backend enforces (utils/zipValidation.js)

// Popup opened from the "ZIP × N" token in the editable Search query box.
// Shows EVERY ZIP code the user added, each in its own editable field, so
// they can fix a typo, delete one, or add more in one place. Works on a
// local draft — nothing changes until "Save" is pressed.
//
// Props:
//   open     — show/hide
//   zipCodes — current list (string[])
//   maxZips  — batch size limit
//   onSave(cleanList) / onClose()
export default function ZipEditModal({ open, zipCodes, maxZips = 50, onSave, onClose }) {
  const [draft, setDraft] = useState([]);
  const [newZip, setNewZip] = useState('');
  const [error, setError] = useState('');
  const listEndRef = useRef(null);

  // Fresh draft every time the popup is opened.
  useEffect(() => {
    if (open) {
      setDraft([...zipCodes]);
      setNewZip('');
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Escape closes, body scroll locked while open (same as ConfirmModal).
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const updateAt = (idx, value) => {
    setDraft((prev) => prev.map((z, i) => (i === idx ? value.replace(/[<>]/g, '') : z)));
    setError('');
  };

  const removeAt = (idx) => {
    setDraft((prev) => prev.filter((_, i) => i !== idx));
    setError('');
  };

  // Supports pasting many at once: "11201, 11211\n11215" -> 3 entries.
  const addNew = () => {
    const parts = newZip
      .split(/[,\n;]+/)
      .map((p) => p.trim().replace(/[<>]/g, ''))
      .filter(Boolean);
    if (parts.length === 0) return;
    setDraft((prev) => [...prev, ...parts]);
    setNewZip('');
    setError('');
    setTimeout(() => listEndRef.current?.scrollIntoView({ block: 'nearest' }), 0);
  };

  const handleSave = () => {
    // Include whatever is still typed in the "add" box so it isn't lost.
    const pending = newZip
      .split(/[,\n;]+/)
      .map((p) => p.trim().replace(/[<>]/g, ''))
      .filter(Boolean);
    const all = [...draft, ...pending].map((z) => z.trim()).filter(Boolean);

    const seen = new Set();
    for (const z of all) {
      if (z.length > MAX_ZIP_LENGTH) {
        setError(`"${z.slice(0, 12)}…" is too long (max ${MAX_ZIP_LENGTH} characters).`);
        return;
      }
      const key = z.toLowerCase();
      if (seen.has(key)) {
        setError(`"${z}" is added more than once — remove the duplicate.`);
        return;
      }
      seen.add(key);
    }
    if (all.length > maxZips) {
      setError(`You can add up to ${maxZips} ZIP codes (you have ${all.length}).`);
      return;
    }
    onSave(all);
  };

  const count = draft.filter((z) => z.trim()).length;

  return createPortal(
    <div
      className="confirm-modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="confirm-modal zip-edit-modal" role="dialog" aria-modal="true" aria-label="Edit ZIP codes">
        <div className="confirm-modal-title">Edit ZIP codes ({count})</div>
        <div className="confirm-modal-message zip-edit-sub">
          A separate search runs for each ZIP code. Change any value, remove it, or add more.
        </div>

        <div className="zip-edit-list">
          {draft.length === 0 && <div className="zip-edit-empty">No ZIP codes yet — add one below.</div>}
          {draft.map((zip, idx) => (
            <div className="zip-edit-row" key={idx}>
              <span className="zip-edit-num">{idx + 1}</span>
              <input
                type="text"
                className="zip-edit-input"
                value={zip}
                maxLength={MAX_ZIP_LENGTH}
                onChange={(e) => updateAt(idx, e.target.value)}
                aria-label={`ZIP code ${idx + 1}`}
              />
              <button
                type="button"
                className="zip-edit-remove"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${zip || 'ZIP code'}`}
                title="Remove"
              >
                ×
              </button>
            </div>
          ))}
          <div ref={listEndRef} />
        </div>

        <div className="zip-edit-add">
          <input
            type="text"
            className="zip-edit-input"
            value={newZip}
            placeholder="Add ZIP code(s) — comma separated…"
            onChange={(e) => setNewZip(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addNew();
              }
            }}
          />
          <button type="button" className="btn btn-secondary btn-compact" onClick={addNew} disabled={!newZip.trim()}>
            Add
          </button>
        </div>

        {error && <p className="field-hint field-hint-warn zip-edit-error">{error}</p>}
        {count === 0 && !error && (
          <p className="field-hint zip-edit-note">
            Saving with no ZIP codes turns ZIP batch mode off (the Town field is used instead).
          </p>
        )}

        <div className="confirm-modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            Save ZIP codes
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}