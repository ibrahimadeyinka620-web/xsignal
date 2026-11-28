import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getOpportunityDetailPath } from '../../config/navigation';
import {
  formatFormatLabel,
  formatWatDateOnly,
  getCategoryTitle,
  getEffectiveOpportunityStatus,
} from '../../services/firebase/opportunityValidation';
import { OpportunityRecord } from '../../types/opportunity';
import { FieldVisualBanner } from '../shared/FieldVisualBanner';
import {
  OpportunityStatusIndicator,
  OrganisationVerificationIndicator,
} from './OpportunityMeta';

interface OpportunityCardProps {
  opportunity: OpportunityRecord;
  directorySearch?: string;
  showCategoryBanner?: boolean;
}

export function OpportunityCard({
  opportunity,
  directorySearch,
  showCategoryBanner = false,
}: OpportunityCardProps) {
  const effectiveStatus = getEffectiveOpportunityStatus(
    opportunity.status,
    opportunity.deadline
  );
  const detailPath = getOpportunityDetailPath(opportunity.id);
  const linkState = directorySearch ? { directorySearch } : undefined;

  const scheduleLabel = opportunity.deadline
    ? `Deadline: ${formatWatDateOnly(opportunity.deadline)}`
    : opportunity.eventDate
      ? `Event: ${formatWatDateOnly(opportunity.eventDate)}`
      : 'No fixed deadline';

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-[#E5DFD3] bg-white transition-colors duration-150 hover:border-[#162A4C]/50">
      {showCategoryBanner && (
        <FieldVisualBanner
          category={opportunity.category}
          aspectClassName="aspect-[21/9]"
        />
      )}

      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD3] pb-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#545A68]">
              <span className="font-mono text-[#B45309]">
                {getCategoryTitle(opportunity.category)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{opportunity.type}</span>
              <span aria-hidden="true">·</span>
              <span>{formatFormatLabel(opportunity.format)}</span>
            </div>
            <OpportunityStatusIndicator status={effectiveStatus} />
          </div>

          <h2 className="mt-4 font-serif text-xl font-semibold tracking-tight text-[#181B22]">
            <Link
              to={detailPath}
              state={linkState}
              className="hover:text-[#162A4C] transition-colors duration-150"
            >
              {opportunity.title}
            </Link>
          </h2>

          <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#545A68]">
            {opportunity.description}
          </p>

          <div className="mt-4 space-y-1.5 border-t border-[#E5DFD3] pt-4 text-xs">
            <p className="text-[#181B22]">
              <span className="text-[#545A68]">Created by </span>
              <span className="font-semibold">{opportunity.organiserName}</span>
            </p>
            <div>
              <OrganisationVerificationIndicator
                verificationStatus={opportunity.verificationStatus}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DFD3] pt-4 text-xs text-[#545A68]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{opportunity.location}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{scheduleLabel}</span>
            </span>
          </div>

          <Link
            to={detailPath}
            state={linkState}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150 whitespace-nowrap"
          >
            <span>View details</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
