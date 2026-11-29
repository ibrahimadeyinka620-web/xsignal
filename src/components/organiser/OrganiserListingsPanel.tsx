import { useState } from 'react';
import {
  AlertCircle,
  Edit3,
  ExternalLink,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  OpportunityStatusIndicator,
  PublicationStatusIndicator,
} from '../opportunities/OpportunityMeta';
import { getOpportunityDetailPath } from '../../config/navigation';
import {
  deleteOrganiserOpportunity,
  formatFirestoreQueryErrorMessage,
  updateOpportunityLifecycleStatus,
} from '../../services/firebase/opportunities';
import {
  formatFormatLabel,
  formatStatusLabel,
  formatWatDateTime,
  getCategoryTitle,
  getEffectiveOpportunityStatus,
} from '../../services/firebase/opportunityValidation';
import { OpportunityRecord, PublicationStatus } from '../../types/opportunity';

interface OrganiserListingsPanelProps {
  opportunities: OpportunityRecord[];
  isLoading: boolean;
  errorMessage: string | null;
  editingOpportunityId: string | null;
  onRetry: () => void;
  onEdit: (opportunity: OpportunityRecord) => void;
  onChanged: (feedbackMessage: string) => Promise<void> | void;
}

export function OrganiserListingsPanel({
  opportunities,
  isLoading,
  errorMessage,
  editingOpportunityId,
  onRetry,
  onEdit,
  onChanged,
}: OrganiserListingsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handlePublicationChange = async (
    opportunity: OpportunityRecord,
    nextPublicationStatus: PublicationStatus
  ) => {
    setActionError(null);
    setBusyId(opportunity.id);
    try {
      await updateOpportunityLifecycleStatus(opportunity.id, {
        publicationStatus: nextPublicationStatus,
      });
      const verb =
        nextPublicationStatus === 'published'
          ? 'Published'
          : nextPublicationStatus === 'draft'
            ? 'Moved to draft'
            : 'Archived';
      await onChanged(`${verb}: "${opportunity.title}".`);
    } catch (error) {
      setActionError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update listing visibility.'
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (opportunity: OpportunityRecord) => {
    setActionError(null);
    setBusyId(opportunity.id);
    try {
      await deleteOrganiserOpportunity(opportunity.id);
      setConfirmDeleteId(null);
      await onChanged(`Deleted "${opportunity.title}".`);
    } catch (error) {
      setActionError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not delete this listing.'
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-labelledby="organiser-listings-heading"
      className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
    >
      <div className="flex flex-col gap-2 border-b border-[#E5DFD3] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="organiser-listings-heading"
            className="font-serif text-2xl font-semibold text-[#181B22]"
          >
            Your opportunities
          </h2>
          <p className="mt-1 text-sm text-[#545A68]">
            Manage drafts, published listings, and archived records for your
            organisation.
          </p>
        </div>
        {!isLoading && !errorMessage && (
          <p className="font-mono text-xs text-[#545A68]">
            {opportunities.length}{' '}
            {opportunities.length === 1 ? 'listing' : 'listings'}
          </p>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-md border border-[#B45309]/40 bg-[#FEF3C7]/40 p-4 text-xs text-[#181B22]"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <span>{actionError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 space-y-4">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] p-5"
            >
              <div className="h-5 w-2/3 rounded bg-[#F3EFE6]" />
              <div className="mt-3 h-4 w-1/2 rounded bg-[#F3EFE6]" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 rounded-md border border-[#B45309]/40 bg-[#FEF3C7]/40 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-sm text-[#181B22]">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : opportunities.length === 0 ? (
        <div className="mt-6 rounded-md border border-[#E5DFD3] bg-[#F3EFE6]/50 p-6">
          <p className="text-sm font-semibold text-[#181B22]">
            No opportunities published yet
          </p>
          <p className="mt-1.5 text-sm text-[#545A68]">
            Use the publishing form above to save a draft or publish your first
            campus opportunity.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {opportunities.map((opp) => {
            const effectiveStatus = getEffectiveOpportunityStatus(
              opp.status,
              opp.deadline
            );
            const isBusy = busyId === opp.id;
            const isEditing = editingOpportunityId === opp.id;
            const isConfirmingDelete = confirmDeleteId === opp.id;

            return (
              <article
                key={opp.id}
                className={`rounded-md border p-5 transition-colors duration-150 ${
                  isEditing
                    ? 'border-[#162A4C] bg-[#FBF9F5]'
                    : 'border-[#E5DFD3] bg-[#FBF9F5]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#545A68]">
                      <span className="font-mono text-[#B45309]">
                        {getCategoryTitle(opp.category)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{opp.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatFormatLabel(opp.format)}</span>
                    </div>
                    <h3 className="mt-2 font-serif text-xl font-semibold text-[#181B22]">
                      {opp.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 shrink-0">
                    <PublicationStatusIndicator
                      publicationStatus={opp.publicationStatus}
                    />
                    <OpportunityStatusIndicator status={effectiveStatus} />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#545A68]">
                  <span>Location: {opp.location}</span>
                  <span>
                    Deadline: {formatWatDateTime(opp.deadline, 'None')}
                  </span>
                  <span>Updated: {formatWatDateTime(opp.updatedAt)}</span>
                  {effectiveStatus !== opp.status && (
                    <span className="font-medium text-[#B45309]">
                      Stored status: {formatStatusLabel(opp.status)} (showing as{' '}
                      {formatStatusLabel(effectiveStatus)} because deadline
                      passed)
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#E5DFD3] pt-4">
                  <Link
                    to={getOpportunityDetailPath(opp.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {opp.publicationStatus === 'published'
                        ? 'View public page'
                        : 'Preview detail'}
                    </span>
                  </Link>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onEdit(opp)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-semibold text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEditing ? 'Editing above' : 'Edit'}</span>
                  </button>

                  {opp.publicationStatus !== 'published' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handlePublicationChange(opp, 'published')
                      }
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#162A4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
                    >
                      {isBusy ? 'Updating...' : 'Publish'}
                    </button>
                  )}

                  {opp.publicationStatus !== 'draft' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handlePublicationChange(opp, 'draft')}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-medium text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
                    >
                      Move to draft
                    </button>
                  )}

                  {opp.publicationStatus !== 'archived' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handlePublicationChange(opp, 'archived')
                      }
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-medium text-[#545A68] hover:bg-[#F3EFE6] hover:text-[#181B22] disabled:opacity-60 transition-colors duration-150"
                    >
                      Archive
                    </button>
                  )}

                  {!isConfirmingDelete ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(opp.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-medium text-[#B45309] hover:bg-[#FEF3C7]/40 disabled:opacity-60 transition-colors duration-150 sm:ml-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                      <span className="text-xs font-medium text-[#B45309]">
                        Confirm permanent deletion?
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConfirmDelete(opp)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#92400E] disabled:opacity-60 transition-colors duration-150"
                      >
                        {isBusy ? 'Deleting...' : 'Confirm delete'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-medium text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
