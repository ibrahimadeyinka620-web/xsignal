import { Timestamp } from 'firebase/firestore';

export type NotificationType =
  | 'deadline'
  | 'interest_match'
  | 'opportunity_change'
  | 'submission_decision'
  | 'experience_update';

export type NotificationTargetType =
  | 'opportunity'
  | 'experience'
  | 'organisation'
  | 'workspace';

export interface StudentNotificationRecord {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  linkPath?: string | null;
  targetType?: NotificationTargetType | null;
  targetId?: string | null;
  createdAt: Timestamp;
}

export type ReportTargetType = 'opportunity' | 'experience' | 'organisation';
export type ReportStatus = 'open' | 'reviewed' | 'resolved';

export interface ContentReportRecord {
  id: string;
  reporterUid: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  status: ReportStatus;
  reviewedBy?: string | null;
  resolutionNote?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ContentReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
}

export type AdminAuditAction =
  | 'experience_moderated'
  | 'organisation_verified'
  | 'organisation_unverified'
  | 'organiser_granted'
  | 'organiser_suspended'
  | 'opportunity_moderated'
  | 'report_updated'
  | 'report_deleted';

export type AdminAuditTargetCollection =
  | 'experiences'
  | 'organisations'
  | 'organisers'
  | 'opportunities'
  | 'reports';

export interface AdminAuditLogRecord {
  id: string;
  actorUid: string;
  action: AdminAuditAction;
  targetCollection: AdminAuditTargetCollection;
  targetId: string;
  summary: string;
  createdAt: Timestamp;
}

export interface OrganiserMarkerRecord {
  id: string;
  uid: string;
  status: 'active' | 'suspended';
  grantedBy: string;
  grantedAt: Timestamp;
}
