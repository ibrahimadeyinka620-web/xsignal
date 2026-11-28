import {
  AdminAuditAction,
  AdminAuditTargetCollection,
  ContentReportInput,
  NotificationTargetType,
  NotificationType,
  ReportStatus,
  ReportTargetType,
} from '../../types/notification';
import { normalizeMultilineText, normalizeText } from './opportunityValidation';
import { isValidFirestoreDocId } from './participationValidation';

export const NOTIFICATION_TITLE_MIN_LENGTH = 1;
export const NOTIFICATION_TITLE_MAX_LENGTH = 160;
export const NOTIFICATION_BODY_MIN_LENGTH = 1;
export const NOTIFICATION_BODY_MAX_LENGTH = 1000;
export const NOTIFICATION_LINK_MAX_LENGTH = 200;

export const REPORT_REASON_MIN_LENGTH = 5;
export const REPORT_REASON_MAX_LENGTH = 1000;
export const REPORT_RESOLUTION_MAX_LENGTH = 1000;
export const EXPERIENCE_REVIEW_NOTE_MAX_LENGTH = 1000;
export const AUDIT_SUMMARY_MIN_LENGTH = 3;
export const AUDIT_SUMMARY_MAX_LENGTH = 300;

export const VALID_NOTIFICATION_TYPES = new Set<NotificationType>([
  'deadline',
  'interest_match',
  'opportunity_change',
  'submission_decision',
  'experience_update',
]);

export const VALID_NOTIFICATION_TARGET_TYPES = new Set<NotificationTargetType>([
  'opportunity',
  'experience',
  'organisation',
  'workspace',
]);

export const VALID_REPORT_TARGET_TYPES = new Set<ReportTargetType>([
  'opportunity',
  'experience',
  'organisation',
]);

export const VALID_REPORT_STATUSES = new Set<ReportStatus>([
  'open',
  'reviewed',
  'resolved',
]);

export const VALID_AUDIT_ACTIONS = new Set<AdminAuditAction>([
  'experience_moderated',
  'organisation_verified',
  'organisation_unverified',
  'organiser_granted',
  'organiser_suspended',
  'opportunity_moderated',
  'report_updated',
  'report_deleted',
]);

export const VALID_AUDIT_COLLECTIONS = new Set<AdminAuditTargetCollection>([
  'experiences',
  'organisations',
  'organisers',
  'opportunities',
  'reports',
]);

/**
 * Accepts only safe, app-internal relative paths (e.g. "/opportunities/abc" or "/workspace").
 * Rejects external URLs, protocol-relative paths ("//..."), embedded schemes, and control chars.
 */
export function sanitizeNotificationLinkPath(
  rawPath: string | null | undefined
): string | null {
  if (typeof rawPath !== 'string') {
    return null;
  }
  const trimmed = rawPath.trim();
  if (trimmed.length === 0 || trimmed.length > NOTIFICATION_LINK_MAX_LENGTH) {
    return null;
  }
  if (/[\r\n\t\0\\]/.test(trimmed)) {
    return null;
  }
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }
  if (trimmed.includes('://')) {
    return null;
  }

  const allowedPrefixes = [
    '/opportunities',
    '/workspace',
    '/discover',
    '/fields',
    '/profile',
    '/organiser',
    '/admin',
  ];
  const isRoot = trimmed === '/';
  const matchesAllowedPrefix = allowedPrefixes.some(
    (prefix) =>
      trimmed === prefix ||
      trimmed.startsWith(`${prefix}/`) ||
      trimmed.startsWith(`${prefix}?`) ||
      trimmed.startsWith(`${prefix}#`)
  );

  if (!isRoot && !matchesAllowedPrefix) {
    return null;
  }

  return trimmed;
}

export function validateNotificationPayload(payload: {
  type: NotificationType;
  title: string;
  body: string;
  linkPath?: string | null;
  targetType?: NotificationTargetType | null;
  targetId?: string | null;
}): string[] {
  const errors: string[] = [];

  if (!VALID_NOTIFICATION_TYPES.has(payload.type)) {
    errors.push('Notification type is invalid.');
  }

  const title = normalizeText(payload.title);
  if (
    title.length < NOTIFICATION_TITLE_MIN_LENGTH ||
    title.length > NOTIFICATION_TITLE_MAX_LENGTH
  ) {
    errors.push(
      `Notification title must be ${NOTIFICATION_TITLE_MIN_LENGTH}–${NOTIFICATION_TITLE_MAX_LENGTH} characters.`
    );
  }

  const body = normalizeMultilineText(payload.body);
  if (
    body.length < NOTIFICATION_BODY_MIN_LENGTH ||
    body.length > NOTIFICATION_BODY_MAX_LENGTH
  ) {
    errors.push(
      `Notification body must be ${NOTIFICATION_BODY_MIN_LENGTH}–${NOTIFICATION_BODY_MAX_LENGTH} characters.`
    );
  }

  if (
    payload.linkPath !== undefined &&
    payload.linkPath !== null &&
    sanitizeNotificationLinkPath(payload.linkPath) === null
  ) {
    errors.push('Notification linkPath must be a valid internal route.');
  }

  if (
    payload.targetType !== undefined &&
    payload.targetType !== null &&
    !VALID_NOTIFICATION_TARGET_TYPES.has(payload.targetType)
  ) {
    errors.push('Notification targetType is invalid.');
  }

  if (
    payload.targetId !== undefined &&
    payload.targetId !== null &&
    !isValidFirestoreDocId(payload.targetId)
  ) {
    errors.push('Notification targetId must be a valid Firestore document ID.');
  }

  return errors;
}

export type ReportValidationErrors = Partial<
  Record<keyof ContentReportInput, string>
>;

export function validateReportInput(
  input: ContentReportInput
): ReportValidationErrors {
  const errors: ReportValidationErrors = {};

  if (!VALID_REPORT_TARGET_TYPES.has(input.targetType)) {
    errors.targetType = 'Select a valid content type to report.';
  }

  if (!isValidFirestoreDocId(input.targetId.trim())) {
    errors.targetId = 'Reported item ID is invalid.';
  }

  const cleanReason = normalizeMultilineText(input.reason);
  if (cleanReason.length < REPORT_REASON_MIN_LENGTH) {
    errors.reason = `Describe the issue in at least ${REPORT_REASON_MIN_LENGTH} characters.`;
  } else if (cleanReason.length > REPORT_REASON_MAX_LENGTH) {
    errors.reason = `Report reason must be ${REPORT_REASON_MAX_LENGTH} characters or fewer.`;
  }

  return errors;
}

function stableHexHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h2 >>> 0).toString(16).padStart(8, '0') +
    (h1 >>> 0).toString(16).padStart(8, '0')
  );
}

/**
 * Generates a deterministic Firestore document ID per (reporterUid, targetType, targetId)
 * to prevent duplicate open-report spam by the same student against the same target.
 */
export function buildDeterministicReportId(
  reporterUid: string,
  targetType: ReportTargetType,
  targetId: string
): string {
  const safeUid = reporterUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
  const safeTarget = targetId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const digest = stableHexHash(`${reporterUid}:${targetType}:${targetId}`);
  return `rep_${safeUid}_${targetType}_${safeTarget}_${digest}`.slice(0, 128);
}

export function validateAdminExperienceDecision(options: {
  decision: 'approved' | 'rejected' | 'changes_requested';
  reviewNote: string;
}): string | null {
  if (
    options.decision !== 'approved' &&
    options.decision !== 'rejected' &&
    options.decision !== 'changes_requested'
  ) {
    return 'Select a valid moderation decision.';
  }

  const cleanNote = normalizeMultilineText(options.reviewNote);
  if (cleanNote.length > EXPERIENCE_REVIEW_NOTE_MAX_LENGTH) {
    return `Review note must be ${EXPERIENCE_REVIEW_NOTE_MAX_LENGTH} characters or fewer.`;
  }

  if (
    (options.decision === 'rejected' ||
      options.decision === 'changes_requested') &&
    cleanNote.length < 5
  ) {
    return 'Provide a clear review note (at least 5 characters) when requesting changes or rejecting.';
  }

  return null;
}

export function validateReportResolutionInput(options: {
  status: ReportStatus;
  resolutionNote: string;
}): string | null {
  if (!VALID_REPORT_STATUSES.has(options.status)) {
    return 'Select a valid report status.';
  }
  const cleanNote = normalizeMultilineText(options.resolutionNote);
  if (cleanNote.length > REPORT_RESOLUTION_MAX_LENGTH) {
    return `Resolution note must be ${REPORT_RESOLUTION_MAX_LENGTH} characters or fewer.`;
  }
  if (options.status === 'resolved' && cleanNote.length < 3) {
    return 'Add a brief resolution note when marking a report resolved.';
  }
  return null;
}

export function validateOrganiserRoleGrantInput(options: {
  uid: string;
  status: 'active' | 'suspended';
}): string | null {
  if (!isValidFirestoreDocId(options.uid.trim())) {
    return 'Enter a valid Firebase Auth UID (1–128 alphanumeric, hyphen, or underscore characters).';
  }
  if (options.status !== 'active' && options.status !== 'suspended') {
    return 'Select active or suspended status.';
  }
  return null;
}

export function validateAdminAuditSummary(rawSummary: string): string {
  const clean = normalizeText(rawSummary);
  if (clean.length < AUDIT_SUMMARY_MIN_LENGTH) {
    return 'Administrative action recorded';
  }
  return clean.slice(0, AUDIT_SUMMARY_MAX_LENGTH);
}

export function formatNotificationTypeLabel(type: NotificationType): string {
  switch (type) {
    case 'deadline':
      return 'Upcoming Deadline';
    case 'interest_match':
      return 'Interest Match';
    case 'opportunity_change':
      return 'Opportunity Update';
    case 'submission_decision':
      return 'Submission Decision';
    case 'experience_update':
      return 'Experience Update';
  }
}
