import { History } from 'lucide-react';
import { formatWatDateTime } from '../../services/firebase/opportunityValidation';
import { AdminAuditLogRecord } from '../../types/notification';

interface AuditLogPanelProps {
  logs: AdminAuditLogRecord[];
}

export function AuditLogPanel({ logs }: AuditLogPanelProps) {
  return (
    <section
      aria-labelledby="audit-log-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="border-b border-[#E5DFD3] pb-5">
        <h2
          id="audit-log-heading"
          className="font-serif text-xl font-semibold text-[#181B22]"
        >
          Administrative Audit Log
        </h2>
        <p className="mt-1 text-sm text-[#545A68]">
          Append-only record of moderation decisions, organisation
          verifications, organiser role changes, and report handling written
          atomically alongside every admin mutation.
        </p>
      </div>

      {logs.length === 0 ? (
        <div className="mt-6 rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/50 p-6 text-sm text-[#545A68]">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-[#162A4C]" aria-hidden="true" />
            <span>No administrative audit log entries recorded yet.</span>
          </div>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {logs.map((entry) => (
            <li
              key={entry.id}
              className="rounded-lg border border-[#E5DFD3] bg-[#FBF9F5]/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-[#B45309]">
                    {entry.action}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#162A4C]">
                    {entry.targetCollection}/{entry.targetId}
                  </span>
                </div>
                <span className="font-mono text-[#545A68]">
                  {formatWatDateTime(entry.createdAt)}
                </span>
              </div>
              <p className="mt-2 text-sm text-[#181B22]">{entry.summary}</p>
              <p className="mt-1 font-mono text-xs text-[#545A68]">
                Actor UID: {entry.actorUid}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
