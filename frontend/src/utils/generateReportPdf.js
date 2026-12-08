import { jsPDF } from 'jspdf';
import autoTableImport from 'jspdf-autotable';

// jspdf-autotable ships a UMD build. Depending on how the bundler resolves
// its CommonJS/ESM interop, the default export sometimes arrives already
// unwrapped (a plain function) and sometimes double-wrapped as
// `{ default: fn }`. In the built (production) app this project was
// getting the double-wrapped shape, so calling `autoTable(...)` was really
// calling an object — which crashed with the minified
// "(0 , _T.default) is not a function" error the moment "Save in PDF" ran
// (it worked fine in `npm run dev`, which uses a different module
// pipeline, so the bug only showed up after deploying). Resolving
// whichever shape we actually got, instead of assuming one, fixes it in
// both dev and the production build.
const autoTable = typeof autoTableImport === 'function' ? autoTableImport : autoTableImport?.default;

// Same on-theme colors as styles.css (:root --ink / --teal / --line etc),
// hand-picked here since jsPDF needs plain RGB arrays, not CSS variables.
const INK = [21, 15, 46];
const TEAL = [23, 184, 144];
const BLUE = [62, 124, 255];
const MUTED = [107, 114, 128];
const LINE = [236, 233, 247];

// All dates in the PDF are rendered in Pakistan time with an explicit
// 12-hour clock — same fix as sheetsService.js#formatSheetTimestamp and
// adminController.js#formatReportTimestamp — so a saved report never shows
// a different, server-timezone AM/PM than what the sheet/dashboard show.
function formatDatePKT(value) {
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

const PERIOD_LABEL = { day: 'Daily', week: 'Weekly', month: 'Monthly' };

// Draws a simple horizontal bar chart as real vector shapes (rects + text)
// — the same "biggest bar wins" visual language as
// components/analytics/UsersComparisonBarChart.jsx / CountryDonutChart.jsx
// on the live Admin Dashboard, redrawn natively in the PDF (not a
// screenshot) so it stays crisp and prints cleanly at any zoom.
// Returns the Y position right after the chart, so the caller can stack
// the next section underneath it.
function drawBarChart(doc, { title, rows, x, y, width, color, barHeight = 15, gap = 9 }) {
  doc.setFont(undefined, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.text(title, x, y);
  let cursorY = y + 14;

  if (!rows || rows.length === 0) {
    doc.setFont(undefined, 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    doc.text('No data for this period.', x, cursorY + 6);
    return cursorY + 22;
  }

  const maxVal = Math.max(...rows.map((r) => r.value || 0), 1);
  const labelWidth = 118;
  const valueWidth = 34;
  const barAreaWidth = Math.max(width - labelWidth - valueWidth, 20);

  rows.forEach((row) => {
    const label = row.label && row.label.length > 22 ? `${row.label.slice(0, 20)}…` : row.label || '—';
    const value = row.value || 0;
    const barWidth = Math.max((value / maxVal) * barAreaWidth, 2);

    doc.setFont(undefined, 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(label, x, cursorY + barHeight / 2 + 3);

    doc.setFillColor(...LINE);
    doc.roundedRect(x + labelWidth, cursorY, barAreaWidth, barHeight, 2, 2, 'F');

    doc.setFillColor(...color);
    doc.roundedRect(x + labelWidth, cursorY, barWidth, barHeight, 2, 2, 'F');

    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(String(value), x + labelWidth + barAreaWidth + 6, cursorY + barHeight / 2 + 3);

    cursorY += barHeight + gap;
  });

  return cursorY + 8;
}

function drawKpiRow(doc, kpis, x, y, totalWidth) {
  const cardGap = 8;
  const cardWidth = (totalWidth - cardGap * (kpis.length - 1)) / kpis.length;

  kpis.forEach((kpi, i) => {
    const cx = x + i * (cardWidth + cardGap);
    doc.setFillColor(250, 250, 252);
    doc.setDrawColor(...LINE);
    doc.roundedRect(cx, y, cardWidth, 46, 4, 4, 'FD');

    doc.setFont(undefined, 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...INK);
    doc.text(String(kpi.value), cx + 10, y + 20);

    doc.setFont(undefined, 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(kpi.label, cx + 10, y + 34);
  });

  return y + 46 + 24;
}

/**
 * Builds a formatted, on-theme .pdf straight from a saved report's JSON
 * snapshot (same object the .xlsx download uses — see
 * adminController.js#downloadReport / getReportById) and triggers a
 * browser download. Runs entirely client-side; no extra backend endpoint
 * needed beyond fetching the report detail (getAdminReportDetail).
 */
export function generateAdminReportPdf(report) {
  if (typeof autoTable !== 'function') {
    // Should never happen after the interop fix above, but fail with a
    // readable message instead of a cryptic minified crash if some future
    // dependency update changes the export shape again.
    throw new Error('PDF table renderer failed to load (jspdf-autotable). Try refreshing the page.');
  }

  const { overview = {}, leadsByUser = [], leadsByCountry = [], queries = [] } = report.summary || {};

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  // --- Header banner ---
  doc.setFillColor(...INK);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont(undefined, 'bold');
  doc.setFontSize(16);
  doc.text('Scrappx — Admin Report', margin, 30);
  doc.setFont(undefined, 'normal');
  doc.setFontSize(10.5);
  doc.text(report.label || `${PERIOD_LABEL[report.period] || ''} report`, margin, 48);

  let y = 92;
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(`Range: ${formatDatePKT(report.rangeStart)}  –  ${formatDatePKT(report.rangeEnd)}`, margin, y);
  y += 13;
  doc.text(
    `Saved by ${report.createdByName || report.createdByEmail || 'admin'} on ${formatDatePKT(report.createdAt)}`,
    margin,
    y
  );
  y += 24;

  // --- KPI summary cards ---
  y = drawKpiRow(
    doc,
    [
      { label: 'Total Leads', value: overview.totalLeads ?? 0 },
      { label: 'Successful', value: overview.successful ?? 0 },
      { label: 'Failed', value: overview.failed ?? 0 },
      { label: 'Searches', value: overview.totalJobs ?? 0 },
      { label: 'Active Users', value: overview.activeUsers ?? 0 },
    ],
    margin,
    y,
    pageWidth - margin * 2
  );

  // --- Charts: Leads by Country + Leads by User, side by side ---
  const colWidth = (pageWidth - margin * 2 - 24) / 2;
  const countryRows = (leadsByCountry || [])
    .slice(0, 8)
    .map((r) => ({ label: r.country || 'Unknown', value: r.count || 0 }));
  const userRows = (leadsByUser || [])
    .slice(0, 8)
    .map((r) => ({ label: r.name || r.email || `User #${r.userId}`, value: r.leadsCount || 0 }));

  const countryEndY = drawBarChart(doc, {
    title: 'Leads by Country',
    rows: countryRows,
    x: margin,
    y,
    width: colWidth,
    color: BLUE,
  });
  const userEndY = drawBarChart(doc, {
    title: 'Leads by User',
    rows: userRows,
    x: margin + colWidth + 24,
    y,
    width: colWidth,
    color: TEAL,
  });

  y = Math.max(countryEndY, userEndY) + 10;

  // --- Recent searches table ---
  doc.setFont(undefined, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.text('Recent Searches (All Users)', margin, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['User', 'Niche', 'Country', 'Status', 'Leads Found', 'Started']],
    body: (queries || []).map((q) => [
      q.userName || q.userEmail || `User #${q.userId}`,
      q.niche || q.productType || '—',
      q.countryName || '—',
      q.status,
      String(q.leadsFound ?? 0),
      formatDatePKT(q.createdAt),
    ]),
    styles: { fontSize: 8.5, textColor: INK, lineColor: LINE },
    headStyles: { fillColor: INK, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 250, 252] },
  });

  const filename = `${(report.label || 'admin-report').replace(/[^a-z0-9 _-]/gi, '')}.pdf`;
  doc.save(filename);
}