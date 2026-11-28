import { useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Eye,
  Flag,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getOpportunityDetailPath } from '../../config/navigation';
import {
  deleteContentReport,
  fetchOpportunitySummaryForAdmin,
  moderateOpportunityListing,
  updateReportStatus,
} from '../../services/firebase/admin';
import {
  REPORT_RESOLUTION_MAX_LENGTH,
  validateReportResolutionInput,
} from '../../services/firebase/notificationAndReportValidation';
import { formatWatDateTime } from '../../services/firebase/opportunityValidation';
import { ContentReportRecord, ReportStatus } from '../../types/notification';

interface ReportsModerationPanelProps {
  adminUid: string;
  reports: ContentReportRecord[];
  onUpdated: (message: string) => Promise<void>;
}

const REPORT_FILTERS: Array<{ value: 'all' | ReportStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
];

export function ReportsModerationPanel({
  adminUid,
  reports,
  onUpdated,
}: ReportsModerationPanelProps) {
  const [filter, setFilter] = useState<'all' | ReportStatus>('open');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const visible = reports.filter((item) =>
    filter === 'all' ? true : item.status === filter
  );

  const handleStatusChange = async (
    report: ContentReportRecord,
    status: ReportStatus
  ) => {
    const note = notesById[report.id] ?? report.resolutionNote ?? '';
    const validationError = validateReportResolutionInput({
      status,
      resolutionNote: note,
    });
    if (validationError) {
      setErrorById((prev) => ({ ...prev, [report.id]: validationError }));
      return;
    }

    setBusyId(report.id);
    setErrorById((prev) => ({ ...prev, [report.id]: '' }));
    try {
      await updateReportStatus({
        adminUid,
        reportId: report.id,
        status,
        resolutionNote: note,
      });
      await onUpdated(`Report ${report.id} updated to "${status}".`);
    } catch (error) {
      setErrorById((prev) => ({
        ...prev,
        [report.id]:
          error instanceof Error && error.message.trim().length > 0
            ? error.message
            : 'Could not update report status.',
      }));
    } finally {
      setBusyId(null);
    }
  };

  const handleArchiveReportedOpportunity = async (
    report: ContentReportRecord
  ) => {
    setBusyId(report.id);
    setErrorById((prev) => ({ ...prev, [report.id]: '' }));
    try {
      const opp = await fetchOpportunitySummaryForAdmin(report.targetId);
      if (!opp) {
        setErrorById((prev) => ({
          ...prev,
          [report.id]: 'Target opportunity was not found or was already deleted.',
        }));
        return;
      }
      await moderateOpportunityListing({
        adminUid,
        opportunityId: opp.id,
        title: opp.title,
        publicationStatus: 'archived',
      });
      await updateReportStatus({
        adminUid,
        reportId: report.id,
        status: 'resolved',
        resolutionNote:
          (notesById[report.id] ?? report.resolutionNote ?? '').trim() ||
          `Archived offending opportunity "${opp.title}".`,
      });
      await onUpdated(
        `Archived reported opportunity "${opp.title}" and resolved report.`
      );
    } catch (error) {
      setErrorById((prev) => ({
        ...prev,
        [report.id]:
          error instanceof Error && error.message.trim().length > 0
            ? error.message
            : 'Could not archive target opportunity.',
      }));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReport = async (report: ContentReportRecord) => {
    setBusyId(report.id);
    setErrorById((prev) => ({ ...prev, [report.id]: '' }));
    try {
      await deleteContentReport({
        adminUid,
        reportId: report.id,
      });
      await onUpdated(`Deleted report ${report.id} with audit log entry.`);
    } catch (error) {
      setErrorById((prev) => ({
        ...prev,
        [report.id]:
          error instanceof Error && error.message.trim().length > 0
            ? error.message
            : 'Could not delete report.',
      }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-labelledby="reports-moderation-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="flex flex-col gap-4 border-b border-[#E5DFD3] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="reports-moderation-heading"
            className="font-serif text-xl font-semibold text-[#181B22]"
          >
            Content Reports Queue
          </h2>
          <p className="mt-1 text-sm text-[#545A68]">
            Review student-submitted reports for inaccurate, unsafe, or
            expired listings and experiences.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {REPORT_FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`inline-flex min-h-[40px] items-center rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                filter === opt.value
                  ? 'border-[#162A4C] bg-[#162A4C] text-white'
                  : 'border-[#E5DFD3] bg-[#FBF9F5] text-[#181B22] hover:bg-[#F3EFE6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="mt-6 rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/50 p-6 text-sm text-[#545A68]">
          <div className="flex items-center gap-2.5">
            <Flag className="h-4 w-4 text-[#162A4C]" aria-hidden="true" />
            <span>No reports in the {filter} state.</span>
          </div>
        </div>
      ) : (
        <ul className="mt-6 space-y-5">
          {visible.map((report) => {
            const noteValue =
              notesById[report.id] ?? report.resolutionNote ?? '';
            const isBusy = busyId === report.id;
            const errMsg = errorById[report.id];

            return (
              <li
                key={report.id}
                className="rounded-lg border border-[#E5DFD3] bg-[#FBF9F5]/70 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD3] pb-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[#545A68]">
                    <span className="font-mono uppercase text-[#B45309]">
                      {report.targetType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      Target ID: {report.targetId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">Status: {report.status}</span>
                  </div>
                  <span className="font-mono text-[#545A68]">
                    Filed {formatWatDateTime(report.createdAt)}
                  </span>
                </div>

                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#181B22]">
                  {report.reason}
                </p>

                <p className="mt-2 font-mono text-xs text-[#545A68]">
                  Reporter UID: {report.reporterUid}
                </p>

                <div className="mt-4">
                  <label
                    htmlFor={`report-note-${report.id}`}
                    className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
                  >
                    Resolution note (required when marking resolved)
                  </label>
                  <textarea
                    id={`report-note-${report.id}`}
                    rows={2}
                    maxLength={REPORT_RESOLUTION_MAX_LENGTH}
                    value={noteValue}
                    disabled={isBusy}
                    onChange={(event) =>
                      setNotesById((prev) => ({
                        ...prev,
                        [report.id]: event.target.value,
                      }))
                    }
                    placeholder="Record what action was taken or why no change was needed..."
                    className="mt-1.5 w-full rounded-md border border-[#E5DFD3] bg-white px-3 py-2 text-sm text-[#181B22]"
                  />
                </div>

                {errMsg && (
                  <p role="alert" className="mt-2 text-xs font-medium text-[#B45309]">
                    {errMsg}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {report.targetType === 'opportunity' && (
                    <>
                      <Link
                        to={getOpportunityDetailPath(report.targetId)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6]"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>Inspect listing</span>
                      </Link>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleArchiveReportedOpportunity(report)
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#B45309]/40 bg-white px-4 py-2 text-xs font-semibold text-[#B45309] hover:bg-[#FEF3C7]/40 disabled:opacity-60"
                      >
                        <Archive className="h-4 w-4" aria-hidden="true" />
                        <span>Archive listing & resolve</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleStatusChange(report, 'reviewed')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60"
                  >
                    <span>Mark reviewed</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleStatusChange(report, 'resolved')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#162A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Mark resolved</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDeleteReport(report)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-medium text-[#545A68] hover:border-[#B45309]/40 hover:text-[#B45309] disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete report</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
