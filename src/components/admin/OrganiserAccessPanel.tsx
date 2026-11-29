import { FormEvent, useState } from 'react';
import { ShieldOff, UserCheck, UserPlus } from 'lucide-react';
import { grantOrSuspendOrganiser } from '../../services/firebase/admin';
import { validateOrganiserRoleGrantInput } from '../../services/firebase/notificationAndReportValidation';
import { formatFirestoreQueryErrorMessage } from '../../services/firebase/opportunities';
import { formatWatDateTime } from '../../services/firebase/opportunityValidation';
import { OrganiserMarkerRecord } from '../../types/notification';

interface OrganiserAccessPanelProps {
  adminUid: string;
  organisers: OrganiserMarkerRecord[];
  onUpdated: (message: string) => Promise<void>;
}

export function OrganiserAccessPanel({
  adminUid,
  organisers,
  onUpdated,
}: OrganiserAccessPanelProps) {
  const [targetUid, setTargetUid] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGrantByUid = async (event: FormEvent) => {
    event.preventDefault();
    const validationError = validateOrganiserRoleGrantInput({
      uid: targetUid,
      status: 'active',
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const cleanUid = targetUid.trim();
      await grantOrSuspendOrganiser({
        adminUid,
        targetUid: cleanUid,
        status: 'active',
      });
      setTargetUid('');
      await onUpdated(`Granted active organiser access to UID ${cleanUid}.`);
    } catch (error) {
      setErrorMsg(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not grant organiser access.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (marker: OrganiserMarkerRecord) => {
    const nextStatus = marker.status === 'active' ? 'suspended' : 'active';
    setBusyUid(marker.uid);
    setErrorMsg(null);
    try {
      await grantOrSuspendOrganiser({
        adminUid,
        targetUid: marker.uid,
        status: nextStatus,
      });
      await onUpdated(
        `Updated organiser UID ${marker.uid} status to "${nextStatus}".`
      );
    } catch (error) {
      setErrorMsg(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update organiser status.'
        )
      );
    } finally {
      setBusyUid(null);
    }
  };

  const ownOrganiserMarker = organisers.find((item) => item.uid === adminUid);
  const hasOwnActiveMarker = ownOrganiserMarker?.status === 'active';

  const handleGrantOwnUid = async () => {
    if (!adminUid) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await grantOrSuspendOrganiser({
        adminUid,
        targetUid: adminUid,
        status: 'active',
      });
      await onUpdated(
        `Granted active organiser access to your account (${adminUid}).`
      );
    } catch (error) {
      setErrorMsg(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not grant organiser access.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="organiser-access-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="border-b border-[#E5DFD3] pb-5">
        <h2
          id="organiser-access-heading"
          className="font-serif text-xl font-semibold text-[#181B22]"
        >
          Organiser Role Management
        </h2>
        <p className="mt-1 text-sm text-[#545A68]">
          Grant or suspend <span className="font-mono">organisers/{'{uid}'}</span>{' '}
          role markers. Students cannot self-promote to organiser; all changes
          are recorded in the admin audit log.
        </p>
      </div>

      {adminUid && !hasOwnActiveMarker && (
        <div className="mt-5 flex flex-col gap-3 rounded-lg border border-[#162A4C]/25 bg-[#F3EFE6]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#181B22]">
              Your current admin account does not have active organiser access yet
            </p>
            <p className="mt-0.5 font-mono text-xs text-[#545A68] break-all">
              Your UID: {adminUid}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleGrantOwnUid()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#162A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <UserCheck className="h-4 w-4" aria-hidden="true" />
            <span>
              {isSubmitting ? 'Granting...' : 'Grant active organiser to my UID'}
            </span>
          </button>
        </div>
      )}

      <form
        onSubmit={handleGrantByUid}
        noValidate
        className="mt-6 flex flex-col gap-3 rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="grant-organiser-uid"
            className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
          >
            Student Firebase Auth UID
          </label>
          <input
            id="grant-organiser-uid"
            type="text"
            value={targetUid}
            disabled={isSubmitting}
            onChange={(event) => setTargetUid(event.target.value)}
            placeholder="Enter exact Firebase Auth UID..."
            className="mt-1.5 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 font-mono text-sm text-[#181B22]"
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{isSubmitting ? 'Granting...' : 'Grant active organiser'}</span>
        </button>
      </form>

      {errorMsg && (
        <p
          role="alert"
          className="mt-4 rounded-md border border-[#B45309]/40 bg-[#FEF3C7] p-3 text-xs font-medium text-[#181B22]"
        >
          {errorMsg}
        </p>
      )}

      {organisers.length === 0 ? (
        <p className="mt-6 text-sm text-[#545A68]">
          No organiser markers found yet.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {organisers.map((marker) => {
            const isActive = marker.status === 'active';
            const isBusy = busyUid === marker.uid;

            return (
              <li
                key={marker.id}
                className="flex flex-col gap-3 rounded-lg border border-[#E5DFD3] bg-[#FBF9F5]/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-mono font-semibold ${
                        isActive ? 'text-[#162A4C]' : 'text-[#B45309]'
                      }`}
                    >
                      {marker.status.toUpperCase()}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#181B22] break-all">
                      {marker.uid}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#545A68]">
                    Updated {formatWatDateTime(marker.grantedAt)} · by{' '}
                    {marker.grantedBy}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleToggleStatus(marker)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-4 py-2 text-xs font-semibold transition-colors duration-150 disabled:opacity-60 shrink-0 ${
                    isActive
                      ? 'border-[#B45309]/40 bg-white text-[#B45309] hover:bg-[#FEF3C7]/40'
                      : 'border-[#162A4C]/40 bg-white text-[#162A4C] hover:bg-[#F3EFE6]'
                  }`}
                >
                  {isActive ? (
                    <>
                      <ShieldOff className="h-4 w-4" aria-hidden="true" />
                      <span>Suspend</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Restore active</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
