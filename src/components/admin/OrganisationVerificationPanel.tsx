import { useState } from 'react';
import { Building2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { setOrganisationVerificationStatus } from '../../services/firebase/admin';
import { formatFirestoreQueryErrorMessage } from '../../services/firebase/opportunities';
import { formatWatDateTime } from '../../services/firebase/opportunityValidation';
import { OrganisationRecord } from '../../types/opportunity';

interface OrganisationVerificationPanelProps {
  adminUid: string;
  organisations: OrganisationRecord[];
  onUpdated: (message: string) => Promise<void>;
}

export function OrganisationVerificationPanel({
  adminUid,
  organisations,
  onUpdated,
}: OrganisationVerificationPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleToggleVerification = async (org: OrganisationRecord) => {
    const nextStatus =
      org.verificationStatus === 'verified' ? 'unverified' : 'verified';
    setBusyId(org.id);
    setErrorMsg(null);
    try {
      const syncedCount = await setOrganisationVerificationStatus({
        adminUid,
        orgId: org.id,
        orgName: org.name,
        verificationStatus: nextStatus,
      });
      await onUpdated(
        `Organisation "${org.name}" marked ${nextStatus} (synced ${syncedCount} opportunity listing${syncedCount === 1 ? '' : 's'}).`
      );
    } catch (error) {
      setErrorMsg(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update organisation verification status.'
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-labelledby="org-verification-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="border-b border-[#E5DFD3] pb-5">
        <h2
          id="org-verification-heading"
          className="font-serif text-xl font-semibold text-[#181B22]"
        >
          Organisation Verification Management
        </h2>
        <p className="mt-1 text-sm text-[#545A68]">
          Publisher attribution only identifies who created a listing;
          verification independently confirms Campus Signal administrators have
          reviewed that organisation. Toggling verification updates the
          organisation and syncs its existing opportunity listings.
        </p>
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="mt-4 rounded-md border border-[#B45309]/40 bg-[#FEF3C7] p-3 text-xs font-medium text-[#181B22]"
        >
          {errorMsg}
        </p>
      )}

      {organisations.length === 0 ? (
        <div className="mt-6 rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/50 p-6 text-sm text-[#545A68]">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-4 w-4 text-[#162A4C]" aria-hidden="true" />
            <span>No organiser profiles have been created yet.</span>
          </div>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {organisations.map((org) => {
            const isVerified = org.verificationStatus === 'verified';
            const isBusy = busyId === org.id;

            return (
              <li
                key={org.id}
                className="flex flex-col gap-4 rounded-lg border border-[#E5DFD3] bg-[#FBF9F5]/70 p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-semibold ${
                        isVerified ? 'text-[#162A4C]' : 'text-[#B45309]'
                      }`}
                    >
                      {isVerified ? (
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#545A68]">
                      Owner UID: {org.ownerUid}
                    </span>
                  </div>

                  <h3 className="mt-2 font-serif text-lg font-semibold text-[#181B22]">
                    {org.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#545A68]">
                    {org.description}
                  </p>

                  {isVerified && org.verifiedAt && (
                    <p className="mt-2 font-mono text-xs text-[#545A68]">
                      Verified at {formatWatDateTime(org.verifiedAt)}
                      {org.verifiedBy ? ` · by ${org.verifiedBy}` : ''}
                    </p>
                  )}
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleVerification(org)}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors duration-150 disabled:opacity-60 ${
                      isVerified
                        ? 'border border-[#B45309]/40 bg-white text-[#B45309] hover:bg-[#FEF3C7]/40'
                        : 'bg-[#162A4C] text-white hover:bg-[#1E3A68]'
                    }`}
                  >
                    <span>
                      {isBusy
                        ? 'Saving...'
                        : isVerified
                          ? 'Mark Unverified'
                          : 'Verify Organisation'}
                    </span>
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
