import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getLeadEnrichment, rerunLeadEnrichment } from '../api';
import './leadInsights.css';

const ACTIVE = new Set(['pending', 'running']);

const STATUS_TEXT = {
  pending: 'Queued',
  running: 'Analyzing…',
  retrying: 'Retrying…',
  done: 'Done',
  partial: 'Partial',
  failed: 'Failed',
  skipped: 'Skipped',
};

export function statusText(status) {
  return STATUS_TEXT[status] || status || '';
}

function Chip({ tone = 'grey', children, title }) {
  return (
    <span className={`li-chip li-chip-${tone}`} title={title}>
      {children}
    </span>
  );
}

function labelTone(label) {
  if (label === 'verified') return 'green';
  if (label === 'likely') return 'amber';
  return 'grey';
}

function Conf({ item }) {
  if (!item || typeof item.confidence !== 'number') return null;
  return (
    <Chip tone={labelTone(item.label)} title={(item.why || []).join('; ') || undefined}>
      {item.label || 'score'} · {item.confidence}%
    </Chip>
  );
}

function money(n, currency) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  const v = n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(2);
  return `${currency ? `${currency} ` : ''}${v}`;
}

function host(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function Link({ url, children }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children || host(url)}
    </a>
  );
}

function Section({ title, count, children }) {
  return (
    <section className="li-section">
      <h4>
        {title}
        {typeof count === 'number' && <span className="li-count">{count}</span>}
      </h4>
      {children}
    </section>
  );
}

const Empty = ({ children = 'Not found' }) => <p className="li-empty">{children}</p>;

const PLATFORM_NAMES = {
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  twitter: 'X / Twitter',
  youtube: 'YouTube',
  pinterest: 'Pinterest',
  linkedinCompany: 'LinkedIn (company)',
  linkedinPerson: 'LinkedIn (person)',
};
const platformName = (k) => PLATFORM_NAMES[k] || k;

// Right-hand slide-over with everything we found for ONE lead, each fact with
// its source link and confidence, plus the Re-run button.
export default function LeadInsightsDrawer({ leadId, storeName, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSources, setShowSources] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getLeadEnrichment(leadId);
      setData(res);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not load insights.');
    }
  }, [leadId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const status = data?.enrichment?.status || null;

  // Keep refreshing while it is being worked on.
  useEffect(() => {
    if (!ACTIVE.has(status)) return undefined;
    const id = setInterval(() => {
      load();
      onChanged?.();
    }, 4000);
    return () => clearInterval(id);
  }, [status, load, onChanged]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rerun = async () => {
    setBusy(true);
    setError('');
    try {
      await rerunLeadEnrichment(leadId);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not re-run.');
    } finally {
      setBusy(false);
    }
  };

  const e = data?.enrichment || null;
  const lead = data?.lead || null;
  const canRerun = data?.aiEnabled && !ACTIVE.has(status) && !busy;
  const sources = e?.sources || {};
  const urls = Array.isArray(sources) ? sources : sources.urls || [];
  const notFound = Array.isArray(sources.notFound) ? sources.notFound : [];
  const owner = e?.owner || null;
  const socials = Object.entries(e?.companySocials || {});
  const employees = Array.isArray(e?.employees) ? e.employees : [];
  const drawbacks = Array.isArray(e?.drawbacks) ? e.drawbacks : [];
  const improvements = Array.isArray(e?.improvements) ? e.improvements : [];
  const address = e?.address || null;
  const techStack = e?.techStack?.available ? e.techStack : null;
  const catalog = e?.catalog || null;
  const traffic = e?.traffic || null;
  const contacts = e?.contacts || null;
  const people = contacts?.available && Array.isArray(contacts.people) ? contacts.people : [];
  const finished = status === 'done' || status === 'partial';

  return createPortal(
    <div className="li-overlay" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <aside className="li-drawer" role="dialog" aria-modal="true" aria-label="Lead insights">
        <header className="li-head">
          <div>
            <div className="li-title">{lead?.storeName || storeName || 'Lead insights'}</div>
            {lead?.website && (
              <div className="li-sub">
                <Link url={lead.website} />
              </div>
            )}
          </div>
          <button type="button" className="li-close" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </header>

        <div className="li-body">
          {error && <div className="li-error">{error}</div>}
          {!data && !error && <p className="li-empty">Loading…</p>}

          {data && !e && (
            <p className="li-empty">
              This lead has no insights yet.{' '}
              {data.aiEnabled ? 'Mature leads are analyzed automatically.' : 'AI insights are switched off.'}
            </p>
          )}

          {e && (
            <>
              <div className="li-statusrow">
                <span className={`li-status li-status-${status}`}>
                  {ACTIVE.has(status) && <span className="li-spin" aria-hidden="true" />}
                  {statusText(status)}
                </span>
                {typeof e.confidence === 'number' && finished && <Chip tone="blue">overall {e.confidence}%</Chip>}
                {sources.reusedFromLeadId && <Chip title="Same website was analyzed recently, so that result was reused.">reused</Chip>}
              </div>
              {(status === 'failed' || status === 'skipped') && e.error && <div className="li-error">{e.error}</div>}
              {status === 'partial' && (
                <p className="li-note">
                  Some parts could not be found or verified. Only facts with a real source are shown.
                </p>
              )}

              <Section title="Owner / founder">
                {owner ? (
                  <div className="li-card">
                    <div className="li-row">
                      <strong>{owner.name}</strong>
                      {owner.title && <span className="li-muted"> — {owner.title}</span>}
                      {owner.workEmail && (
                        <span className="li-muted">
                          {' '}
                          · <a href={`mailto:${owner.workEmail}`}>{owner.workEmail}</a> ({owner.workEmailStatus || 'unverified'})
                        </span>
                      )}
                      <Conf item={owner} />
                    </div>
                    <div className="li-links">
                      {Object.entries(owner.profiles || {}).map(([k, p]) => (
                        <span key={k} className="li-link-item">
                          <Link url={p.url}>{platformName(k)}</Link>
                          <Conf item={p} />
                        </span>
                      ))}
                      {!Object.keys(owner.profiles || {}).length && <span className="li-muted">No public profile verified</span>}
                    </div>
                    {owner.sources?.length > 0 && (
                      <div className="li-src">
                        Source: {owner.sources.slice(0, 3).map((u) => (
                          <Link key={u} url={u} />
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <Empty>Not found / not verified</Empty>
                )}
              </Section>

              <Section title="Company address">
                {address ? (
                  <div className="li-card">
                    <div className="li-row">
                      {address.formatted}
                      <Conf item={address} />
                    </div>
                    {address.geo && <div className="li-src">Checked on OpenStreetMap</div>}
                  </div>
                ) : (
                  <Empty />
                )}
              </Section>

              <Section title="Company socials" count={socials.length}>
                {socials.length ? (
                  <div className="li-links">
                    {socials.map(([k, s]) => (
                      <span key={k} className="li-link-item">
                        <Link url={s.url}>{platformName(k)}</Link>
                        <Conf item={s} />
                      </span>
                    ))}
                  </div>
                ) : (
                  <Empty>None verified</Empty>
                )}
              </Section>

              <Section title="Public employees" count={employees.length}>
                {employees.length ? (
                  employees.map((p, i) => (
                    <div className="li-card" key={`${p.name}-${i}`}>
                      <div className="li-row">
                        <strong>{p.name}</strong>
                        {p.role && <span className="li-muted"> — {p.role}</span>}
                        <Conf item={p} />
                      </div>
                      <div className="li-src">
                        {p.profileUrl && <Link url={p.profileUrl}>Profile</Link>}
                        {(p.sources || []).slice(0, 2).map((u) => (
                          <Link key={u} url={u} />
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty>{finished ? 'No public employees found' : 'Not found'}</Empty>
                )}
              </Section>

              <Section title="Decision makers (work email)" count={people.length}>
                {people.length ? (
                  people.map((p, i) => (
                    <div className="li-card" key={`${p.email}-${i}`}>
                      <div className="li-row">
                        <strong>{p.name || p.email}</strong>
                        {p.role && <span className="li-muted"> — {p.role}</span>}
                        <Chip tone={labelTone(p.label)} title="Email check by the provider">
                          {p.emailStatus || 'unverified'}
                        </Chip>
                      </div>
                      <div className="li-src">
                        <a href={`mailto:${p.email}`}>{p.email}</a>
                        {p.linkedin && <Link url={p.linkedin}>LinkedIn</Link>}
                        {(p.sources || []).slice(0, 2).map((u) => (
                          <Link key={u} url={u} />
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty>{contacts?.reason || (contacts?.available ? 'No decision makers found' : 'Not available')}</Empty>
                )}
              </Section>

              <Section title="Tech stack" count={techStack?.apps?.length || 0}>
                {techStack ? (
                  <>
                    <div className="li-links">
                      {techStack.platform && <Chip tone="blue">{techStack.platform}</Chip>}
                      {techStack.theme && <Chip>theme: {techStack.theme}</Chip>}
                    </div>
                    {Object.entries(techStack.byCategory || {}).map(([cat, names]) => (
                      <div className="li-row" key={cat}>
                        <span className="li-muted">{cat}:</span>{' '}
                        {names.map((n) => (
                          <Chip key={n} tone="green">
                            {n}
                          </Chip>
                        ))}
                      </div>
                    ))}
                    {!techStack.apps?.length && <Empty>No known apps seen on the homepage</Empty>}
                    {(techStack.hotFor || []).length > 0 && (
                      <div className="li-card">
                        <div className="li-row">
                          <strong>Hot lead for</strong>
                        </div>
                        {techStack.hotFor.map((h) => (
                          <div className="li-muted li-evidence" key={h.agency}>
                            {h.agency} — {h.because}
                          </div>
                        ))}
                      </div>
                    )}
                    {techStack.note && <div className="li-src">{techStack.note}</div>}
                  </>
                ) : (
                  <Empty>Not available</Empty>
                )}
              </Section>

              <Section title="Products & catalog">
                {catalog?.available ? (
                  <>
                    <div className="li-links">
                      <Chip tone="blue">
                        {catalog.totalProducts}
                        {catalog.totalCapped ? '+' : ''} products
                      </Chip>
                      {catalog.avgPrice != null && <Chip>avg price {money(catalog.avgPrice, catalog.currency)}</Chip>}
                      {catalog.aovEstimate?.value != null && (
                        <Chip tone="green" title={catalog.aovEstimate.basis}>
                          AOV est. {money(catalog.aovEstimate.value, catalog.currency)}
                        </Chip>
                      )}
                      {catalog.minPrice != null && (
                        <Chip>
                          range {money(catalog.minPrice)} – {money(catalog.maxPrice)}
                        </Chip>
                      )}
                      {catalog.onSaleCount > 0 && <Chip tone="amber">{catalog.onSaleCount} on sale</Chip>}
                    </div>
                    {(catalog.topCategories || []).length > 0 && (
                      <div className="li-row">
                        <span className="li-muted">Top categories:</span>{' '}
                        {catalog.topCategories.map((c) => (
                          <Chip key={c.name}>
                            {c.name} · {c.products}
                          </Chip>
                        ))}
                      </div>
                    )}
                    {(catalog.bestSellers || []).length > 0 && (
                      <div className="li-card">
                        <div className="li-row">
                          <strong>Best sellers</strong>
                          <span className="li-muted"> (store’s own best-selling order)</span>
                        </div>
                        {catalog.bestSellers.map((b) => (
                          <div className="li-row" key={b.url || b.title}>
                            {b.url ? <Link url={b.url}>{b.title}</Link> : b.title}
                            <span className="li-muted"> {b.price != null ? money(b.price, catalog.currency) : ''}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="li-src">
                      Read from the store’s public product list ({catalog.productsRead} products read). AOV is
                      estimated from the best sellers’ average price.
                    </div>
                  </>
                ) : (
                  <Empty>{catalog?.reason || 'Not available'}</Empty>
                )}
              </Section>

              <Section title="Traffic & revenue (estimate)">
                {traffic?.available ? (
                  <>
                    <div className="li-links">
                      {traffic.monthlyVisits != null && (
                        <Chip tone="blue">{Number(traffic.monthlyVisits).toLocaleString('en-US')} visits / month</Chip>
                      )}
                      {traffic.monthlyRevenueUsd != null && (
                        <Chip tone="green">~${Math.round(traffic.monthlyRevenueUsd).toLocaleString('en-US')} / month</Chip>
                      )}
                      {traffic.revenueBand && <Chip>{traffic.revenueBand}</Chip>}
                      {traffic.rank != null && <Chip>rank #{Number(traffic.rank).toLocaleString('en-US')}</Chip>}
                    </div>
                    <div className="li-src">
                      Source: {traffic.provider === 'storeleads' ? 'Store Leads' : 'SimilarWeb'}. {traffic.note}
                    </div>
                  </>
                ) : (
                  <Empty>{traffic?.reason || 'Not available'}</Empty>
                )}
              </Section>

              <Section title="Drawbacks (proof-based)" count={drawbacks.length}>
                {drawbacks.length ? (
                  drawbacks.map((d, i) => (
                    <div className="li-card" key={`${d.key || d.issue}-${i}`}>
                      <div className="li-row">
                        <Chip tone={d.severity === 'high' ? 'red' : d.severity === 'medium' ? 'amber' : 'grey'}>
                          {d.severity || 'low'}
                        </Chip>
                        <span>{d.issue}</span>
                      </div>
                      {d.evidence && <div className="li-muted li-evidence">Evidence: {d.evidence}</div>}
                      <div className="li-src">
                        <span>{d.origin === 'site-audit' ? 'Measured from the store' : 'Found on the web'}</span>
                        {d.source && <Link url={d.source} />}
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty />
                )}
              </Section>

              <Section title="How they could improve" count={improvements.length}>
                {improvements.length ? (
                  improvements.map((im, i) => (
                    <div className="li-card" key={`${im.idea}-${i}`}>
                      <div className="li-row">
                        <Chip tone={im.priority === 'high' ? 'red' : im.priority === 'medium' ? 'amber' : 'grey'}>
                          {im.priority}
                        </Chip>
                        <span>{im.idea}</span>
                      </div>
                      {im.why && <div className="li-muted li-evidence">{im.why}</div>}
                    </div>
                  ))
                ) : (
                  <Empty />
                )}
              </Section>

              {notFound.length > 0 && (
                <Section title="Searched but not found">
                  <ul className="li-list">
                    {notFound.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </Section>
              )}

              {urls.length > 0 && (
                <Section title="All sources" count={urls.length}>
                  <button type="button" className="li-toggle" onClick={() => setShowSources((v) => !v)}>
                    {showSources ? 'Hide' : 'Show'} source links
                  </button>
                  {showSources && (
                    <ul className="li-list">
                      {urls.map((u) => (
                        <li key={u}>
                          <Link url={u}>{u}</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              )}
            </>
          )}
        </div>

        <footer className="li-foot">
          <span className="li-muted">Public business information only. Facts without a source are dropped.</span>
          <button type="button" className="li-rerun" onClick={rerun} disabled={!canRerun || !data}>
            {busy ? 'Starting…' : ACTIVE.has(status) ? 'In progress…' : 'Re-run'}
          </button>
        </footer>
      </aside>
    </div>,
    document.body
  );
}