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

export interface NotificationPrefs {
  inApp?: boolean;
  email?: boolean;
}

export interface PrivateProfileData {
  email?: string;
  notificationPrefs?: NotificationPrefs;
}

export interface OpportunityDocData {
  title: string;
  description?: string;
  organiserId?: string;
  organiserOwnerUid?: string;
  organiserName?: string;
  verificationStatus?: 'unverified' | 'verified';
  category: string;
  type?: string;
  format?: string;
  eligibility?: string;
  location?: string;
  deadline?: unknown;
  eventDate?: unknown;
  cost?: string | null;
  registrationUrl?: string;
  status: string;
  publicationStatus: string;
}

export interface ExperienceDocData {
  authorUid: string;
  title: string;
  category: string;
  reviewStatus: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  reviewNote?: string | null;
}

export interface BuiltNotificationPayload {
  type: NotificationType;
  title: string;
  body: string;
  read: false;
  linkPath: string;
  targetType: NotificationTargetType;
  targetId: string;
}

export const SIGNIFICANT_OPPORTUNITY_FIELDS = [
  'status',
  'publicationStatus',
  'deadline',
  'eventDate',
  'location',
  'title',
] as const;

export type SignificantOpportunityField =
  (typeof SIGNIFICANT_OPPORTUNITY_FIELDS)[number];

const CATEGORY_MATCH_TERMS: Record<string, string[]> = {
  'software-digital': [
    'software-digital',
    'software & digital systems',
    'software',
    'web & mobile engineering',
    'data analysis',
    'cybersecurity',
    'open-source clubs',
  ],
  'hardware-engineering': [
    'hardware-engineering',
    'hardware & engineering',
    'hardware',
    'embedded systems & iot',
    'robotics prototyping',
    'energy & materials',
    'cad fabrication',
  ],
  'civic-policy': [
    'civic-policy',
    'civic impact & policy',
    'civic',
    'public policy dialogue',
    'community outreach',
    'sustainability projects',
    'civic technology',
  ],
  'research-inquiry': [
    'research-inquiry',
    'research & lab inquiry',
    'research',
    'faculty lab projects',
    'research colloquia',
    'field data collection',
    'academic writing',
  ],
  'design-storytelling': [
    'design-storytelling',
    'design & storytelling',
    'design',
    'interface & graphic design',
    'editorial journalism',
    'documentary media',
    'creative direction',
  ],
  'campus-ventures': [
    'campus-ventures',
    'campus ventures',
    'ventures',
    'social enterprises',
    'product validation',
    'venture clinics',
    'cooperative initiatives',
  ],
  'sports-physical': [
    'sports-physical',
    'sports & physical activities',
    'sports',
    'football',
    'basketball',
    'athletics',
    'other campus sports & fitness',
  ],
};

export function sanitizeInternalNotificationLinkPath(
  rawPath: string | null | undefined
): string {
  if (typeof rawPath !== 'string') {
    return '/workspace';
  }
  const trimmed = rawPath.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 200 ||
    /[\r\n\t\0\\]/.test(trimmed) ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('://')
  ) {
    return '/workspace';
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
  const isAllowed =
    trimmed === '/' ||
    allowedPrefixes.some(
      (prefix) =>
        trimmed === prefix ||
        trimmed.startsWith(`${prefix}/`) ||
        trimmed.startsWith(`${prefix}?`) ||
        trimmed.startsWith(`${prefix}#`)
    );

  return isAllowed ? trimmed : '/workspace';
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function clampText(raw: string, maxLength: number): string {
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`;
}

export function toEpochMillis(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.getTime();
  }
  if (typeof value === 'object' && value !== null) {
    const candidate = value as {
      toMillis?: () => number;
      seconds?: number;
      _seconds?: number;
    };
    if (typeof candidate.toMillis === 'function') {
      const ms = candidate.toMillis();
      return Number.isFinite(ms) ? ms : null;
    }
    if (typeof candidate.seconds === 'number') {
      return candidate.seconds * 1000;
    }
    if (typeof candidate._seconds === 'number') {
      return candidate._seconds * 1000;
    }
  }
  return null;
}

export function formatWatTimestamp(value: unknown): string {
  const ms = toEpochMillis(value);
  if (ms === null) {
    return 'No date set';
  }
  return (
    new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms)) + ' WAT'
  );
}

export function detectSignificantOpportunityChanges(
  before: Partial<OpportunityDocData>,
  after: Partial<OpportunityDocData>
): SignificantOpportunityField[] {
  const changed: SignificantOpportunityField[] = [];

  for (const field of SIGNIFICANT_OPPORTUNITY_FIELDS) {
    if (field === 'deadline' || field === 'eventDate') {
      const beforeMs = toEpochMillis(before[field]);
      const afterMs = toEpochMillis(after[field]);
      if (beforeMs !== afterMs) {
        changed.push(field);
      }
      continue;
    }

    const beforeStr = typeof before[field] === 'string' ? before[field].trim() : '';
    const afterStr = typeof after[field] === 'string' ? after[field].trim() : '';
    if (beforeStr !== afterStr) {
      changed.push(field);
    }
  }

  return changed;
}

export function doesInterestMatchOpportunity(
  selectedInterests: unknown,
  opportunity: Pick<OpportunityDocData, 'category' | 'title' | 'type'>
): boolean {
  if (!Array.isArray(selectedInterests) || selectedInterests.length === 0) {
    return false;
  }

  const categoryTerms = CATEGORY_MATCH_TERMS[opportunity.category] ?? [
    opportunity.category.toLowerCase(),
  ];
  const searchableText = [
    opportunity.category,
    opportunity.title,
    opportunity.type ?? '',
    ...categoryTerms,
  ]
    .join(' ')
    .toLowerCase();

  for (const rawInterest of selectedInterests.slice(0, 20)) {
    if (typeof rawInterest !== 'string') continue;
    const normalized = rawInterest.trim().toLowerCase();
    if (normalized.length < 2) continue;

    if (categoryTerms.includes(normalized)) {
      return true;
    }

    if (normalized.length >= 3 && searchableText.includes(normalized)) {
      return true;
    }
  }

  return false;
}

export function deduplicateUids(
  uidGroups: Iterable<string>,
  excludeUid?: string
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const rawUid of uidGroups) {
    const uid = rawUid.trim();
    if (!isValidFirestoreId(uid)) continue;
    if (excludeUid && uid === excludeUid) continue;
    if (seen.has(uid)) continue;
    seen.add(uid);
    result.push(uid);
  }
  return result;
}

export function buildInterestMatchNotification(
  opportunityId: string,
  opportunity: Pick<OpportunityDocData, 'title' | 'organiserName' | 'category'>
): { notificationId: string; payload: BuiltNotificationPayload } {
  const linkPath = sanitizeInternalNotificationLinkPath(
    `/opportunities/${encodeURIComponent(opportunityId)}`
  );
  const organiserPart = opportunity.organiserName
    ? ` by ${opportunity.organiserName}`
    : '';

  return {
    notificationId: `interest_${opportunityId}`.slice(0, 128),
    payload: {
      type: 'interest_match',
      title: clampText(`New matching opportunity: ${opportunity.title}`, 160),
      body: clampText(
        `A published listing${organiserPart} matches one of your selected exploration interests.`,
        1000
      ),
      read: false,
      linkPath,
      targetType: 'opportunity',
      targetId: opportunityId,
    },
  };
}

export function buildOpportunityChangeNotification(
  opportunityId: string,
  opportunity: Pick<OpportunityDocData, 'title' | 'publicationStatus' | 'status'>,
  changedFields: SignificantOpportunityField[],
  eventTag: string
): { notificationId: string; payload: BuiltNotificationPayload } {
  const fieldLabels: Record<SignificantOpportunityField, string> = {
    status: 'status',
    publicationStatus: 'visibility',
    deadline: 'deadline',
    eventDate: 'event date',
    location: 'location',
    title: 'title',
  };
  const labelList = changedFields.map((f) => fieldLabels[f]).join(', ');
  const isArchivedOrDraft = opportunity.publicationStatus !== 'published';
  const linkPath = isArchivedOrDraft
    ? '/workspace'
    : sanitizeInternalNotificationLinkPath(
        `/opportunities/${encodeURIComponent(opportunityId)}`
      );

  const body = isArchivedOrDraft
    ? `An opportunity you bookmarked or marked interested ("${opportunity.title}") is no longer publicly listed (updated: ${labelList}).`
    : `Updated ${labelList} for "${opportunity.title}" (status: ${opportunity.status}).`;

  const safeTag = eventTag.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'update';
  return {
    notificationId: `oppchange_${opportunityId}_${safeTag}`.slice(0, 128),
    payload: {
      type: 'opportunity_change',
      title: clampText(`Opportunity update: ${opportunity.title}`, 160),
      body: clampText(body, 1000),
      read: false,
      linkPath,
      targetType: isArchivedOrDraft ? 'workspace' : 'opportunity',
      targetId: isArchivedOrDraft ? 'workspace' : opportunityId,
    },
  };
}

export function buildDeadlineWindowKey(
  deadlineMs: number,
  nowMs: number
): '24h' | '48h' | null {
  const remainingMs = deadlineMs - nowMs;
  if (remainingMs <= 0) {
    return null;
  }
  const hoursRemaining = remainingMs / (1000 * 60 * 60);
  if (hoursRemaining <= 24) {
    return '24h';
  }
  if (hoursRemaining <= 48) {
    return '48h';
  }
  return null;
}

export function buildDeadlineReminderNotification(
  opportunityId: string,
  opportunity: Pick<OpportunityDocData, 'title' | 'deadline'>,
  windowKey: '24h' | '48h'
): { notificationId: string; payload: BuiltNotificationPayload } {
  const linkPath = sanitizeInternalNotificationLinkPath(
    `/opportunities/${encodeURIComponent(opportunityId)}`
  );
  const windowLabel = windowKey === '24h' ? 'within 24 hours' : 'within 48 hours';

  return {
    notificationId: `deadline_${opportunityId}_${windowKey}`.slice(0, 128),
    payload: {
      type: 'deadline',
      title: clampText(`Upcoming deadline: ${opportunity.title}`, 160),
      body: clampText(
        `Reminder: registration or submission closes ${windowLabel} (${formatWatTimestamp(opportunity.deadline)}).`,
        1000
      ),
      read: false,
      linkPath,
      targetType: 'opportunity',
      targetId: opportunityId,
    },
  };
}

export function buildExperienceDecisionNotification(
  experienceId: string,
  experience: ExperienceDocData,
  decisionTag: string
): { notificationId: string; payload: BuiltNotificationPayload } {
  const statusLabel =
    experience.reviewStatus === 'approved'
      ? 'Approved'
      : experience.reviewStatus === 'changes_requested'
        ? 'Changes requested'
        : 'Rejected';

  const noteSnippet =
    experience.reviewNote && experience.reviewNote.trim().length > 0
      ? ` Moderator note: ${experience.reviewNote.trim()}`
      : '';

  const body =
    experience.reviewStatus === 'approved'
      ? `Your submitted experience "${experience.title}" has been approved and is now visible in Approved Community Experiences.${noteSnippet}`
      : experience.reviewStatus === 'changes_requested'
        ? `An administrator requested changes on "${experience.title}" before approval.${noteSnippet}`
        : `Your experience submission "${experience.title}" was not approved.${noteSnippet}`;

  const linkPath =
    experience.reviewStatus === 'approved' ? '/fields' : '/workspace';
  const safeTag =
    decisionTag.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
    experience.reviewStatus;

  return {
    notificationId:
      `decision_${experienceId}_${experience.reviewStatus}_${safeTag}`.slice(
        0,
        128
      ),
    payload: {
      type: 'submission_decision',
      title: clampText(
        `Experience review (${statusLabel}): ${experience.title}`,
        160
      ),
      body: clampText(body, 1000),
      read: false,
      linkPath,
      targetType: 'experience',
      targetId: experienceId,
    },
  };
}

export function shouldSendInApp(profile: PrivateProfileData | null): boolean {
  return profile?.notificationPrefs?.inApp === true;
}

export function shouldSendEmail(profile: PrivateProfileData | null): boolean {
  return (
    profile?.notificationPrefs?.email === true &&
    typeof profile.email === 'string' &&
    profile.email.includes('@')
  );
}
