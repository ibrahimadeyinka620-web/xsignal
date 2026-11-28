import { Timestamp } from 'firebase/firestore';
import { OpportunityCategoryValue } from './opportunity';

export type ParticipationTargetType = 'opportunity' | 'experience';

export type ExperienceReviewStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'changes_requested';

export interface SavedOpportunityRecord {
  id: string;
  opportunityId: string;
  savedAt: Timestamp;
}

export interface InterestedOpportunityRecord {
  id: string;
  opportunityId: string;
  markedAt: Timestamp;
}

export interface ParticipationRecord {
  id: string;
  targetType: ParticipationTargetType;
  targetId: string;
  targetTitle: string;
  selfReported: true;
  notes?: string | null;
  completedAt: Timestamp;
  updatedAt: Timestamp;
}

export interface StudentReflectionRecord {
  id: string;
  title: string;
  content: string;
  relatedRecordId?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ExperienceSubmissionRecord {
  id: string;
  authorUid: string;
  title: string;
  description: string;
  category: OpportunityCategoryValue;
  reviewStatus: ExperienceReviewStatus;
  reviewedBy?: string | null;
  reviewedAt?: Timestamp | null;
  reviewNote?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ParticipationFormInput {
  targetType: ParticipationTargetType;
  targetId: string;
  targetTitle: string;
  notes: string;
}

export interface ReflectionFormInput {
  title: string;
  content: string;
  relatedRecordId: string;
}

export interface ExperienceSubmissionInput {
  title: string;
  description: string;
  category: OpportunityCategoryValue;
}
