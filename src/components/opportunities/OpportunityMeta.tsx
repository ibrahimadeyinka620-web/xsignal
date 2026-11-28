import {
  Archive,
  CheckCircle2,
  Clock,
  Eye,
  FileEdit,
  Shield,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  formatPublicationLabel,
  formatStatusLabel,
} from '../../services/firebase/opportunityValidation';
import {
  OpportunityRecordStatus,
  PublicationStatus,
  VerificationStatus,
} from '../../types/opportunity';

interface OpportunityStatusIndicatorProps {
  status: OpportunityRecordStatus;
}

export function OpportunityStatusIndicator({
  status,
}: OpportunityStatusIndicatorProps) {
  switch (status) {
    case 'open':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#162A4C]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatStatusLabel(status)}</span>
        </span>
      );
    case 'upcoming':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#B45309]">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatStatusLabel(status)}</span>
        </span>
      );
    case 'closed':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#545A68]">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatStatusLabel(status)}</span>
        </span>
      );
    case 'expired':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#545A68]">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatStatusLabel(status)}</span>
        </span>
      );
  }
}

interface OrganisationVerificationIndicatorProps {
  verificationStatus: VerificationStatus;
}

export function OrganisationVerificationIndicator({
  verificationStatus,
}: OrganisationVerificationIndicatorProps) {
  if (verificationStatus === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162A4C]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#162A4C]" aria-hidden="true" />
        <span>Verified organisation</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#545A68]">
      <Shield className="h-3.5 w-3.5 shrink-0 text-[#545A68]" aria-hidden="true" />
      <span>Unverified organisation</span>
    </span>
  );
}

interface PublicationStatusIndicatorProps {
  publicationStatus: PublicationStatus;
}

export function PublicationStatusIndicator({
  publicationStatus,
}: PublicationStatusIndicatorProps) {
  switch (publicationStatus) {
    case 'published':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#162A4C]">
          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatPublicationLabel(publicationStatus)}</span>
        </span>
      );
    case 'draft':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#B45309]">
          <FileEdit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatPublicationLabel(publicationStatus)}</span>
        </span>
      );
    case 'archived':
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#545A68]">
          <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formatPublicationLabel(publicationStatus)}</span>
        </span>
      );
  }
}
