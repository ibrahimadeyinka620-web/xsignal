import { Timestamp } from 'firebase/firestore';
import { FieldCategoryId } from './navigation';

export type VerificationStatus = 'unverified' | 'verified';

export type OpportunityRecordStatus = 'open' | 'upcoming' | 'closed' | 'expired';

export type OpportunityStatusFilter = 'active' | 'all' | OpportunityRecordStatus;

export type PublicationStatus = 'draft' | 'published' | 'archived';

export type OpportunityFormatValue = 'in-person' | 'hybrid' | 'online';

export type OpportunityCategoryValue =
  | Exclude<FieldCategoryId, 'all'>
  | 'other';

export const CANONICAL_OPPORTUNITY_TYPES = [
  'Hackathons',
  'Workshops',
  'Research opportunities',
  'Student communities',
  'Volunteer activities',
  'Peer-learning activities',
  'Innovation challenges',
  'Design challenges',
  'Conferences',
  'Competitions',
  'Other',
] as const;

export type CanonicalOpportunityType =
  (typeof CANONICAL_OPPORTUNITY_TYPES)[number];

export interface OrganisationRecord {
  id: string;
  name: string;
  description: string;
  ownerUid: string;
  verificationStatus: VerificationStatus;
  verifiedAt?: Timestamp | null;
  verifiedBy?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface OpportunityRecord {
  id: string;
  title: string;
  description: string;
  organiserId: string;
  organiserOwnerUid: string;
  organiserName: string;
  verificationStatus: VerificationStatus;
  category: OpportunityCategoryValue;
  type: string;
  format: OpportunityFormatValue;
  eligibility: string;
  location: string;
  deadline?: Timestamp | null;
  eventDate?: Timestamp | null;
  cost?: string | null;
  registrationUrl: string;
  status: OpportunityRecordStatus;
  publicationStatus: PublicationStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface OrganisationFormInput {
  name: string;
  description: string;
}

export interface OpportunityFormInput {
  title: string;
  description: string;
  organiserId: string;
  category: OpportunityCategoryValue;
  type: string;
  format: OpportunityFormatValue;
  eligibility: string;
  location: string;
  deadline: string;
  eventDate: string;
  cost: string;
  registrationUrl: string;
  status: OpportunityRecordStatus;
  publicationStatus: PublicationStatus;
}
