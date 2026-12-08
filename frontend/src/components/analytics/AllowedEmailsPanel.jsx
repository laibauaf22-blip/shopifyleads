import React, { useCallback, useEffect, useState } from 'react';
import { getAllowedEmails, addAllowedEmail, removeAllowedEmail } from '../../api';
import ConfirmModal from '../ConfirmModal.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatAddedAt(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d)) return '—';
  return d.toLocaleString('en-US', {
    timeZone: 'Asia/Karachi',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Admin "Allowed Accounts" panel. Lets an admin give a new email permission
 * to sign up / log in to the app, and take that permission away again.
 * Backed by /api/admin/allowed-emails (see backend allowedEmailsController).
 * Admin accounts are shown as locked and cannot be removed.
 */
export default function AllowedEmailsPanel() {
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [confirmRow, setConfirmRow] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await getAllowedEmails());
      setError(null);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to load allowed accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(null), 4000);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    setError(null);
    if (!EMAIL_REGEX.test(clean)) {
      setError('Please enter a valid email address.');
      return;
    }
    setAdding(true);
    try {
      const res = await addAllowedEmail(clean);
      setEmail('');
      flash(res.message || 'Email added.');
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Could not add the email.');
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async () => {
    if (!confirmRow) return;
    setRemoving(true);
    setError(null);
    try {
      const res = await removeAllowedEmail(confirmRow.email);
      flash(res.message || 'Email removed.');
      setConfirmRow(null);
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Could not remove the email.');
      setConfirmRow(null);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="pr-card pr-recent-card" style={{ marginTop: 16 }}>
      <div className="pr-card-head">
        <h3>Allowed Accounts</h3>
      </div>
      <p style={{ margin: '0 0 12px', opacity: 0.8 }}>
        Only these emails can sign up and log in. Add a new email to give access, or remove one to
        revoke it (their existing session ends too).
      </p>

      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <input
          type="email"
          placeholder="newuser@gmail.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={adding}
          style={{ flex: '1 1 260px', minWidth: 0, padding: '10px 12px', borderRadius: 8, border: '1px solid rgba(128,128,128,0.35)', background: 'transparent', color: 'inherit' }}
        />
        <button type="submit" className="btn btn-primary btn-compact" disabled={adding || !email.trim()}>
          {adding ? 'Adding…' : 'Add email'}
        </button>
      </form>

      {message && <p style={{ color: '#16a34a', margin: '0 0 10px' }}>{message}</p>}
      {error && <p style={{ color: '#dc2626', margin: '0 0 10px' }}>{error}</p>}

      {loading ? (
        <p>Loading…</p>
      ) : !rows || rows.length === 0 ? (
        <p>No allowed accounts yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: 'left', opacity: 0.7 }}>
                <th style={{ padding: '8px 6px' }}>Email</th>
                <th style={{ padding: '8px 6px' }}>Status</th>
                <th style={{ padding: '8px 6px' }}>Added by</th>
                <th style={{ padding: '8px 6px' }}>Added on</th>
                <th style={{ padding: '8px 6px' }} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email} style={{ borderTop: '1px solid rgba(128,128,128,0.2)' }}>
                  <td style={{ padding: '8px 6px', wordBreak: 'break-all' }}>
                    {r.email}
                    {r.name ? <span style={{ opacity: 0.6 }}> ({r.name})</span> : null}
                  </td>
                  <td style={{ padding: '8px 6px' }}>
                    {r.isAdmin ? 'Admin' : r.hasAccount ? 'Active' : 'Not signed up yet'}
                  </td>
                  <td style={{ padding: '8px 6px' }}>{r.addedBy || '—'}</td>
                  <td style={{ padding: '8px 6px' }}>{formatAddedAt(r.addedAt)}</td>
                  <td style={{ padding: '8px 6px', textAlign: 'right' }}>
                    {r.isAdmin ? (
                      <span style={{ opacity: 0.5 }}>Locked</span>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-compact" onClick={() => setConfirmRow(r)}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={!!confirmRow}
        title="Remove access?"
        message={confirmRow ? `${confirmRow.email} will no longer be able to log in or use the app.` : ''}
        confirmLabel={removing ? 'Removing…' : 'Yes, remove'}
        cancelLabel="Cancel"
        onConfirm={handleRemove}
        onCancel={() => !removing && setConfirmRow(null)}
      />
    </div>
  );
}