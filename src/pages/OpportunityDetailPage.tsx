import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  ExternalLink,
  Info,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ReportContentDialog } from '../components/moderation/ReportContentDialog';
import { OpportunityEngagementActions } from '../components/opportunities/OpportunityEngagementActions';
import {
  OpportunityStatusIndicator,
  OrganisationVerificationIndicator,
  PublicationStatusIndicator,
} from '../components/opportunities/OpportunityMeta';
import { FieldVisualBanner } from '../components/shared/FieldVisualBanner';
import { ROUTES } from '../config/navigation';
import {
  fetchOpportunityById,
  formatFirestoreQueryErrorMessage,
} from '../services/firebase/opportunities';
import {
  extractSafeHttpsDomain,
  formatFormatLabel,
  formatWatDateTime,
  getCategoryTitle,
  getEffectiveOpportunityStatus,
} from '../services/firebase/opportunityValidation';
import { OpportunityRecord } from '../types/opportunity';

type DetailState =
  | { kind: 'loading' }
  | { kind: 'found'; opportunity: OpportunityRecord }
  | { kind: 'not-found' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string };

interface LocationState {
  directorySearch?: string;
}

export function OpportunityDetailPage() {
  const { opportunityId } = useParams<{ opportunityId: string }>();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const rawSearch = state?.directorySearch;
  const backToDirectory =
    typeof rawSearch === 'string' && rawSearch.startsWith('?')
      ? `${ROUTES.OPPORTUNITIES}${rawSearch}`
      : ROUTES.OPPORTUNITIES;

  const [detailState, setDetailState] = useState<DetailState>({ kind: 'loading' });

  const loadOpportunity = useCallback(async () => {
    if (!opportunityId) {
      setDetailState({ kind: 'not-found' });
      return;
    }

    setDetailState({ kind: 'loading' });
    try {
      const result = await fetchOpportunityById(opportunityId);
      if (result.kind === 'found') {
        setDetailState({ kind: 'found', opportunity: result.opportunity });
      } else if (result.kind === 'unavailable') {
        setDetailState({ kind: 'unavailable' });
      } else {
        setDetailState({ kind: 'not-found' });
      }
    } catch (error) {
      setDetailState({
        kind: 'error',
        message: formatFirestoreQueryErrorMessage(
          error,
          'Unable to load this opportunity right now.'
        ),
      });
    }
  }, [opportunityId]);

  useEffect(() => {
    void loadOpportunity();
  }, [loadOpportunity]);

  if (detailState.kind === 'loading') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-5 w-48 rounded bg-[#F3EFE6]" />
        <div className="mt-8 h-10 w-3/4 rounded bg-[#F3EFE6]" />
        <div className="mt-4 h-5 w-1/2 rounded bg-[#F3EFE6]" />
        <div className="mt-8 h-48 w-full rounded-xl border border-[#E5DFD3] bg-white p-6" />
      </div>
    );
  }

  if (detailState.kind === 'error') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to={backToDirectory}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Opportunities Directory</span>
        </Link>

        <div
          role="alert"
          className="mt-8 rounded-xl border border-[#B45309]/40 bg-[#FEF3C7]/40 p-6"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[#181B22]">
                Could not load opportunity
              </h1>
              <p className="mt-2 text-sm text-[#545A68]">{detailState.message}</p>
              <button
                type="button"
                onClick={() => void loadOpportunity()}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (detailState.kind === 'not-found' || detailState.kind === 'unavailable') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to={backToDirectory}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Opportunities Directory</span>
        </Link>

        <div className="mt-8 rounded-xl border border-[#E5DFD3] bg-[#F3EFE6]/50 p-7 sm:p-10">
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Opportunity Unavailable
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#181B22]">
            {detailState.kind === 'unavailable'
              ? 'This opportunity is unavailable or no longer public'
              : 'Opportunity not found'}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#545A68]">
            It may have been unpublished, archived by its organiser, or the link
            may be incorrect. Return to the directory to browse currently
            published listings.
          </p>
          <div className="mt-6">
            <Link
              to={backToDirectory}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150"
            >
              <span>Browse Opportunities Directory</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { opportunity } = detailState;
  const effectiveStatus = getEffectiveOpportunityStatus(
    opportunity.status,
    opportunity.deadline
  );
  const safeExternalDomain = extractSafeHttpsDomain(opportunity.registrationUrl);
  const isClosedOrExpired =
    effectiveStatus === 'closed' || effectiveStatus === 'expired';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <Link
        to={backToDirectory}
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Opportunities Directory</span>
      </Link>

      {opportunity.publicationStatus !== 'published' && (
        <aside
          aria-label="Publication visibility notice"
          className="mt-6 flex items-start gap-3 rounded-xl border border-[#B45309]/40 bg-[#FEF3C7]/40 p-4 text-sm text-[#181B22]"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">Visibility notice:</span>
              <PublicationStatusIndicator
                publicationStatus={opportunity.publicationStatus}
              />
            </div>
            <p className="text-xs text-[#545A68]">
              This opportunity is not currently public in the directory. You can
              view this page because you are signed in as its organiser or an
              administrator.
            </p>
          </div>
        </aside>
      )}

      <article className="mt-6">
        <FieldVisualBanner
          category={opportunity.category}
          aspectClassName="aspect-[21/9]"
          badgeText={getCategoryTitle(opportunity.category)}
          className="rounded-xl border border-[#E5DFD3] shadow-sm"
        />

        <header className="mt-6 border-b border-[#E5DFD3] pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#545A68]">
              <span className="font-mono uppercase tracking-wider text-[#B45309]">
                {getCategoryTitle(opportunity.category)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{opportunity.type}</span>
              <span aria-hidden="true">·</span>
              <span>{formatFormatLabel(opportunity.format)}</span>
            </div>
            <OpportunityStatusIndicator status={effectiveStatus} />
          </div>

          <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
            {opportunity.title}
          </h1>

          <div className="mt-5 rounded-xl border border-[#E5DFD3] bg-[#F3EFE6]/55 p-4 sm:p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#181B22]">
                <span className="text-[#545A68]">Created by </span>
                <strong className="font-semibold">
                  {opportunity.organiserName}
                </strong>
              </p>
              <OrganisationVerificationIndicator
                verificationStatus={opportunity.verificationStatus}
              />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#545A68]">
              Publisher attribution identifies the publishing organisation;
              verification status separately indicates whether Campus Signal
              administrators have verified that organisation.
            </p>
          </div>
        </header>

        <OpportunityEngagementActions opportunity={opportunity} />

        {isClosedOrExpired && (
          <aside className="mt-6 flex items-start gap-3 rounded-xl border border-[#E5DFD3] bg-[#F3EFE6]/60 p-4 text-sm text-[#545A68]">
            <Calendar
              className="mt-0.5 h-4 w-4 shrink-0 text-[#181B22]"
              aria-hidden="true"
            />
            <p>
              {effectiveStatus === 'expired'
                ? 'This opportunity’s application deadline has passed. It remains accessible by direct link for reference.'
                : 'Applications or submissions for this opportunity are marked closed. It remains accessible by direct link for reference.'}
            </p>
          </aside>
        )}

        <section aria-labelledby="about-heading" className="mt-8">
          <h2
            id="about-heading"
            className="font-serif text-xl font-semibold text-[#181B22]"
          >
            About this opportunity
          </h2>
          <div className="mt-3 whitespace-pre-line text-base leading-relaxed text-[#181B22]">
            {opportunity.description}
          </div>
        </section>

        <section
          aria-labelledby="details-heading"
          className="mt-8 rounded-xl border border-[#E5DFD3] bg-white p-6"
        >
          <h2
            id="details-heading"
            className="font-serif text-xl font-semibold text-[#181B22]"
          >
            Key details
          </h2>
          <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 border-t border-[#E5DFD3] pt-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Attendance format
              </dt>
              <dd className="mt-1 font-medium text-[#181B22]">
                {formatFormatLabel(opportunity.format)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Location
              </dt>
              <dd className="mt-1 inline-flex items-center gap-1.5 font-medium text-[#181B22]">
                <MapPin className="h-3.5 w-3.5 text-[#545A68]" aria-hidden="true" />
                <span>{opportunity.location}</span>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Eligibility
              </dt>
              <dd className="mt-1 font-medium text-[#181B22]">
                {opportunity.eligibility}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Opportunity type
              </dt>
              <dd className="mt-1 font-medium text-[#181B22]">
                {opportunity.type}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Application deadline
              </dt>
              <dd className="mt-1 font-medium tabular-nums text-[#181B22]">
                {formatWatDateTime(opportunity.deadline)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Event date
              </dt>
              <dd className="mt-1 font-medium tabular-nums text-[#181B22]">
                {formatWatDateTime(opportunity.eventDate)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                Cost
              </dt>
              <dd className="mt-1 font-medium text-[#181B22]">
                {opportunity.cost || 'Not specified'}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="registration-heading"
          className="mt-8 rounded-xl border border-[#E5DFD3] bg-[#F3EFE6]/55 p-6"
        >
          <h2
            id="registration-heading"
            className="font-serif text-xl font-semibold text-[#181B22]"
          >
            Official registration & external link
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#545A68]">
            Registration takes place on the organiser’s official external page.
            Campus Signal does not collect applications on behalf of external
            organisers.
          </p>

          {safeExternalDomain ? (
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <a
                href={opportunity.registrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150"
              >
                <span>
                  {effectiveStatus === 'closed'
                    ? 'Visit official page (applications closed)'
                    : effectiveStatus === 'expired'
                      ? 'Visit official page (deadline passed)'
                      : 'Open official registration link'}
                </span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
              <p className="font-mono text-xs text-[#545A68]">
                Destination: {safeExternalDomain} (opens in new tab)
              </p>
            </div>
          ) : (
            <p className="mt-4 text-sm font-medium text-[#B45309]">
              No valid HTTPS registration link is available for this listing.
            </p>
          )}
        </section>

        <section
          aria-label="Content moderation report"
          className="mt-8 border-t border-[#E5DFD3] pt-6"
        >
          <ReportContentDialog
            targetType="opportunity"
            targetId={opportunity.id}
            targetTitle={opportunity.title}
            buttonLabel="Report inaccurate or unsafe listing"
          />
        </section>
      </article>
    </div>
  );
}
