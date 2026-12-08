import React, { useMemo, useState } from 'react';

const WIDTH = 640;
const HEIGHT = 260;
const PAD_LEFT = 40;
const PAD_RIGHT = 12;
const PAD_TOP = 20;
const PAD_BOTTOM = 28;

function formatBucketLabel(bucket, granularity) {
  const d = new Date(bucket);
  if (isNaN(d)) return '';
  if (granularity === 'hour') {
    return d.toLocaleTimeString(undefined, { hour: 'numeric' });
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// "Nice" round number for the top of the y-axis (1, 2, 5, 10, 20, 50, 100…)
function niceMax(value) {
  if (value <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const norm = value / pow;
  let niceNorm;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;
  return niceNorm * pow;
}

function buildPath(points, key, x, yFor) {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${x(0)} ${yFor(p[key])} L ${x(0)} ${yFor(p[key])}`;
  }
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${yFor(p[key])}`).join(' ');
}

// Multi-series line/area chart: Total Leads (filled area, underlay),
// Successful and Failed as thinner overlay lines — mirrors the target
// design's "Leads Activity" card (area + line combo, legend on top,
// Daily/Weekly/Monthly switch).
export default function LeadsActivityChart({ data, loading, activeTab, onTabChange }) {
  const buckets = data?.buckets || [];
  const granularity = data?.granularity || 'day';
  const [hoverIdx, setHoverIdx] = useState(null);

  const { points, gridLines, innerH, baseline, xFor, yFor, areaPath, totalPath, successPath, failedPath, labelStep } =
    useMemo(() => {
      const iw = WIDTH - PAD_LEFT - PAD_RIGHT;
      const ih = HEIGHT - PAD_TOP - PAD_BOTTOM;
      const base = PAD_TOP + ih;
      const rawMax = Math.max(1, ...buckets.map((b) => b.total));
      const max = niceMax(rawMax);

      const n = buckets.length;
      const x = (i) => (n <= 1 ? PAD_LEFT + iw / 2 : PAD_LEFT + (iw * i) / (n - 1));
      const y = (v) => base - (max ? (v / max) * ih : 0);

      const pts = buckets.map((bucket) => ({
        total: bucket.total,
        successful: bucket.successful,
        failed: bucket.failed,
        label: formatBucketLabel(bucket.bucket, granularity),
      }));

      const tPath = buildPath(pts, 'total', x, y);
      const sPath = buildPath(pts, 'successful', x, y);
      const fPath = buildPath(pts, 'failed', x, y);
      const area = n > 0 ? `${tPath} L ${x(n - 1)} ${base} L ${x(0)} ${base} Z` : '';

      const lines = [0, 0.5, 1].map((f) => ({
        y: PAD_TOP + ih * (1 - f),
        value: Math.round(max * f),
      }));

      const step = n <= 14 ? 1 : Math.ceil(n / 10);

      return {
        points: pts,
        gridLines: lines,
        innerH: ih,
        baseline: base,
        xFor: x,
        yFor: y,
        areaPath: area,
        totalPath: tPath,
        successPath: sPath,
        failedPath: fPath,
        labelStep: step,
      };
    }, [buckets, granularity]);

  const tabs = [
    { key: 'day', label: 'Daily' },
    { key: 'week', label: 'Weekly' },
    { key: 'month', label: 'Monthly' },
  ];

  return (
    <div className="pr-card pr-chart-card">
      <div className="pr-card-head">
        <h3>Leads Activity</h3>
        <div className="pr-tabs pr-tabs--pill">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`pr-tab${activeTab === t.key ? ' is-active' : ''}`}
              onClick={() => onTabChange(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pr-chart-legend pr-chart-legend--top">
        <span><i className="pr-dot pr-dot-line-total" /> Total Leads</span>
        <span><i className="pr-dot pr-dot-line-success" /> Successful</span>
        <span><i className="pr-dot pr-dot-line-failed" /> Failed</span>
      </div>

      {loading ? (
        <div className="pr-skel pr-skel-chart" />
      ) : points.length === 0 ? (
        <div className="pr-empty">No lead activity for this period.</div>
      ) : (
        <>
          {/* Wrapping svg + tooltip in a positioned container lets the
              tooltip below be placed with plain CSS percentages (of the
              svg's own viewBox units), so it tracks the hovered point
              correctly however the svg itself gets scaled/stretched. */}
          <div className="pr-chart-canvas">
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="pr-chart-svg" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="pr-area-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--teal)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {gridLines.map((g, i) => (
                <g key={i}>
                  <line x1={PAD_LEFT} x2={WIDTH - PAD_RIGHT} y1={g.y} y2={g.y} className="pr-chart-grid" />
                  <text x={PAD_LEFT - 8} y={g.y} className="pr-chart-ylabel" textAnchor="end" dominantBaseline="middle">
                    {g.value}
                  </text>
                </g>
              ))}

              <line x1={PAD_LEFT} y1={baseline} x2={WIDTH - PAD_RIGHT} y2={baseline} className="pr-chart-axis" />

              {areaPath && <path d={areaPath} fill="url(#pr-area-fill)" stroke="none" />}
              {totalPath && <path d={totalPath} className="pr-line pr-line-total" fill="none" />}
              {successPath && <path d={successPath} className="pr-line pr-line-success" fill="none" />}
              {failedPath && <path d={failedPath} className="pr-line pr-line-failed" fill="none" />}

              {points.map((p, i) => (
                <g
                  key={i}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx((cur) => (cur === i ? null : cur))}
                >
                  {/* No <title> here anymore — that rendered as the browser's
                      own plain black tooltip. The styled .pr-chart-tooltip
                      div below replaces it. */}
                  <rect x={xFor(i) - 10} y={PAD_TOP} width={20} height={innerH} fill="transparent" />
                  {hoverIdx === i && (
                    <line x1={xFor(i)} x2={xFor(i)} y1={PAD_TOP} y2={baseline} className="pr-chart-hover-line" />
                  )}
                  <circle cx={xFor(i)} cy={yFor(p.total)} r={hoverIdx === i ? 4.5 : 0} className="pr-dot-total" />
                  <circle cx={xFor(i)} cy={yFor(p.successful)} r={hoverIdx === i ? 3.5 : 0} className="pr-dot-success" />
                  <circle cx={xFor(i)} cy={yFor(p.failed)} r={hoverIdx === i ? 3.5 : 0} className="pr-dot-failed" />
                </g>
              ))}
            </svg>

            {hoverIdx !== null && points[hoverIdx] && (
              <div
                className="pr-chart-tooltip"
                style={{
                  left: `${(xFor(hoverIdx) / WIDTH) * 100}%`,
                  // Anchored to the top of the plot area (not the hovered
                  // point's own y) — the dashed vertical hover line already
                  // shows exactly where that point sits, so the tooltip can
                  // stay in one predictable spot instead of jumping up/down
                  // the chart as the data rises and falls between points.
                  top: `${(PAD_TOP / HEIGHT) * 100}%`,
                }}
              >
                <div className="pr-chart-tooltip-date">{points[hoverIdx].label}</div>
                <div className="pr-chart-tooltip-row">
                  <span className="pr-chart-tooltip-dot pr-chart-tooltip-dot--total" />
                  <span className="pr-chart-tooltip-label">Total</span>
                  <span className="pr-chart-tooltip-value">{points[hoverIdx].total}</span>
                </div>
                <div className="pr-chart-tooltip-row">
                  <span className="pr-chart-tooltip-dot pr-chart-tooltip-dot--success" />
                  <span className="pr-chart-tooltip-label">Successful</span>
                  <span className="pr-chart-tooltip-value">{points[hoverIdx].successful}</span>
                </div>
                <div className="pr-chart-tooltip-row">
                  <span className="pr-chart-tooltip-dot pr-chart-tooltip-dot--failed" />
                  <span className="pr-chart-tooltip-label">Failed</span>
                  <span className="pr-chart-tooltip-value">{points[hoverIdx].failed}</span>
                </div>
              </div>
            )}
          </div>
          <div className="pr-chart-xlabels">
            {points
              .filter((_, i) => i % labelStep === 0)
              .map((p, i) => (
                <span key={i}>{p.label}</span>
              ))}
          </div>
        </>
      )}
    </div>
  );
}