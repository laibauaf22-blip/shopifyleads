import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  saveAdminReport,
  getSavedAdminReports,
  getAdminReportDetail,
  deleteAdminReport,
  downloadAdminReport,
} from '../../api';
import { generateAdminReportPdf } from '../../utils/generateReportPdf.js';

const PERIOD_LABEL = { day: 'Daily', week: 'Weekly', month: 'Monthly' };

// All timestamps here are rendered in Pakistan time with an explicit
// 12-hour clock (same fix as backend/src/services/sheetsService.js and
// adminController.js#formatReportTimestamp) so the AM/PM shown here always
// matches the AM/PM the admin actually saved the report at.
function formatSavedAt(value) {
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
 * Admin "Save Report" panel — lives on AdminDashboardPage, right under the
 * day/week/month tabs. "Save current report" freezes the numbers the
 * dashboard is showing right now (for whichever tab is active) into the
 * database (see POST /api/admin/reports); the list below shows every report
 * saved so far, each downloadable as a formatted .xlsx at any time, or
 * removable.
 */
export default function SavedReportsPanel({ activeTab }) {
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);
  const [savedMsg, setSavedMsg] = useState(null);

  // Which report's "Save in PDF / Save in Excel" popup is open, and which
  // format (if any) is currently being generated for it.
  const [formatPickerReport, setFormatPickerReport] = useState(null);
  const [downloadingFormat, setDownloadingFormat] = useState(null); // 'pdf' | 'excel' | null

  const loadReports = useCallback(async () => {
    try {
      const data = await getSavedAdminReports();
      setReports(data.reports || []);
      setError(null);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to load saved reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  // Lock body scroll + Escape-to-close while the format picker is open,
  // same pattern as ConfirmModal.jsx.
  useEffect(() => {
    if (!formatPickerReport) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && !downloadingFormat) setFormatPickerReport(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [formatPickerReport, downloadingFormat]);

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      await saveAdminReport(activeTab);
      setSavedMsg(`${PERIOD_LABEL[activeTab] || 'Daily'} report saved.`);
      await loadReports();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Could not save the report.');
    } finally {
      setSaving(false);
      setTimeout(() => setSavedMsg(null), 4000);
    }
  };

  // Excel keeps hitting the backend (.xlsx built server-side by
  // adminController.js#downloadReport, via ExcelJS) — no change from
  // before, just moved behind the format-picker popup.
  const handleSaveExcel = async (report) => {
    setDownloadingFormat('excel');
    setError(null);
    try {
      await downloadAdminReport(report.id, `${report.label}.xlsx`);
      setFormatPickerReport(null);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Could not download the report.');
    } finally {
      setDownloadingFormat(null);
    }
  };

  // PDF is generated entirely client-side (utils/generateReportPdf.js) —
  // fetch the report's full JSON snapshot first (the list view only has
  // the lightweight totals), then draw the same KPI/chart/table layout the
  // dashboard shows and trigger the browser download.
  const handleSavePdf = async (report) => {
    setDownloadingFormat('pdf');
    setError(null);
    try {
      const fullReport = await getAdminReportDetail(report.id);
      generateAdminReportPdf(fullReport);
      setFormatPickerReport(null);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Could not generate the PDF.');
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleDelete = async (report) => {
    setDeletingId(report.id);
    try {
      await deleteAdminReport(report.id);
      setReports((prev) => (prev || []).filter((r) => r.id !== report.id));
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Could not delete the report.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="pr-card pr-recent-card">
      <div className="pr-card-head">
        <h3>Saved Reports</h3>
        <button type="button" className="btn btn-primary btn-compact" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : `Save ${PERIOD_LABEL[activeTab] || 'Daily'} Report`}
        </button>
      </div>

      {savedMsg && <div className="pr-empty" style={{ color: '#17B890' }}>{savedMsg}</div>}
      {error && <div className="pr-empty" style={{ color: '#e5484d' }}>{error}</div>}

      {loading ? (
        <div className="pr-skel pr-skel-table" />
      ) : !reports || reports.length === 0 ? (
        <div className="pr-empty">No reports saved yet. Pick a tab above and hit "Save".</div>
      ) : (
        <div className="pr-table-wrap">
          <table className="pr-table">
            <thead>
              <tr>
                <th>Report</th>
                <th>Period</th>
                <th>Saved By</th>
                <th>Total Leads</th>
                <th>Searches</th>
                <th>Saved At</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td className="pr-td-strong">{r.label}</td>
                  <td>{PERIOD_LABEL[r.period] || r.period}</td>
                  <td className="pr-td-muted">{r.createdByName || r.createdByEmail || '—'}</td>
                  <td className="pr-td-num pr-td-strong">{r.totalLeads}</td>
                  <td className="pr-td-num">{r.totalJobs}</td>
                  <td className="pr-td-muted">{formatSavedAt(r.createdAt)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-compact"
                      onClick={() => {
                        setError(null);
                        setFormatPickerReport(r);
                      }}
                    >
                      Download
                    </button>{' '}
                    <button
                      type="button"
                      className="btn btn-secondary btn-compact"
                      onClick={() => handleDelete(r)}
                      disabled={deletingId === r.id}
                    >
                      {deletingId === r.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* "Save in PDF / Save in Excel" format picker — reuses the same
          confirm-modal-overlay/.confirm-modal classes as ConfirmModal.jsx
          so it stays on-theme without a new stylesheet. */}
      {formatPickerReport &&
        createPortal(
          <div
            className="confirm-modal-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !downloadingFormat) setFormatPickerReport(null);
            }}
          >
            <div
              className="confirm-modal format-picker-modal"
              role="alertdialog"
              aria-modal="true"
              aria-label="Choose download format"
            >
              <button
                type="button"
                className="format-picker-close"
                onClick={() => setFormatPickerReport(null)}
                disabled={!!downloadingFormat}
                aria-label="Close"
              >
                ×
              </button>
              <div className="confirm-modal-title">Download “{formatPickerReport.label}”</div>
              <div className="confirm-modal-message">
                Choose how you'd like to save this report.
              </div>
              <div className="format-picker-options">
                <button
                  type="button"
                  className="format-picker-option"
                  onClick={() => handleSaveExcel(formatPickerReport)}
                  disabled={!!downloadingFormat}
                >
                  <span className="format-picker-icon format-picker-icon-excel">XLS</span>
                  <span className="format-picker-option-text">
                    <span className="format-picker-option-title">
                      {downloadingFormat === 'excel' ? 'Saving…' : 'Excel Spreadsheet'}
                    </span>
                    <span className="format-picker-option-sub">.xlsx — full data, sortable</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="format-picker-option"
                  onClick={() => handleSavePdf(formatPickerReport)}
                  disabled={!!downloadingFormat}
                >
                  <span className="format-picker-icon format-picker-icon-pdf">PDF</span>
                  <span className="format-picker-option-text">
                    <span className="format-picker-option-title">
                      {downloadingFormat === 'pdf' ? 'Generating…' : 'PDF Report'}
                    </span>
                    <span className="format-picker-option-sub">.pdf — formatted summary</span>
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}