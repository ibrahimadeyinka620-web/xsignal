import { STARTING_FIELDS } from '../../config/fields';
import { OpportunityFilterState } from '../../types/navigation';
import {
  CANONICAL_OPPORTUNITY_TYPES,
  OpportunityCategoryValue,
  OpportunityFormInput,
  OpportunityFormatValue,
  OpportunityRecord,
  OpportunityRecordStatus,
  OrganisationFormInput,
  PublicationStatus,
} from '../../types/opportunity';

export const ORG_NAME_MIN_LENGTH = 2;
export const ORG_NAME_MAX_LENGTH = 120;
export const ORG_DESCRIPTION_MIN_LENGTH = 1;
export const ORG_DESCRIPTION_MAX_LENGTH = 2000;

export const OPP_TITLE_MIN_LENGTH = 3;
export const OPP_TITLE_MAX_LENGTH = 160;
export const OPP_DESCRIPTION_MIN_LENGTH = 10;
export const OPP_DESCRIPTION_MAX_LENGTH = 5000;
export const OPP_TYPE_MIN_LENGTH = 2;
export const OPP_TYPE_MAX_LENGTH = 60;
export const OPP_ELIGIBILITY_MIN_LENGTH = 2;
export const OPP_ELIGIBILITY_MAX_LENGTH = 300;
export const OPP_LOCATION_MIN_LENGTH = 2;
export const OPP_LOCATION_MAX_LENGTH = 200;
export const OPP_COST_MAX_LENGTH = 100;
export const OPP_URL_MIN_LENGTH = 8;
export const OPP_URL_MAX_LENGTH = 500;

export const VALID_OPPORTUNITY_CATEGORIES = new Set<OpportunityCategoryValue>([
  ...STARTING_FIELDS.map((field) => field.id),
  'other',
]);

export const VALID_OPPORTUNITY_FORMATS = new Set<OpportunityFormatValue>([
  'in-person',
  'hybrid',
  'online',
]);

export const VALID_OPPORTUNITY_STATUSES = new Set<OpportunityRecordStatus>([
  'open',
  'upcoming',
  'closed',
  'expired',
]);

export const VALID_PUBLICATION_STATUSES = new Set<PublicationStatus>([
  'draft',
  'published',
  'archived',
]);

export type TimestampLike =
  | Date
  | number
  | { toMillis: () => number; toDate?: () => Date };

export function normalizeText(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function normalizeMultilineText(raw: string): string {
  return raw.trim();
}

export function normalizeOptionalText(raw: string): string | null {
  const clean = normalizeText(raw);
  return clean.length > 0 ? clean : null;
}

export function toMillis(value: TimestampLike | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'object' && typeof value.toMillis === 'function') {
    const ms = value.toMillis();
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

export function toDateValue(value: TimestampLike | null | undefined): Date | null {
  const ms = toMillis(value);
  return ms === null ? null : new Date(ms);
}

export function getEffectiveOpportunityStatus(
  storedStatus: OpportunityRecordStatus,
  deadline: TimestampLike | null | undefined,
  nowMs: number = Date.now()
): OpportunityRecordStatus {
  if (storedStatus === 'closed') {
    return 'closed';
  }
  if (storedStatus === 'expired') {
    return 'expired';
  }
  const deadlineMs = toMillis(deadline);
  if (deadlineMs === null) {
    return storedStatus;
  }
  if ((storedStatus === 'open' || storedStatus === 'upcoming') && deadlineMs < nowMs) {
    return 'expired';
  }
  return storedStatus;
}

export function formatWatDateTime(
  value: TimestampLike | null | undefined,
  emptyLabel = 'Not specified'
): string {
  const date = toDateValue(value);
  if (!date) {
    return emptyLabel;
  }
  try {
    const formatted = new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
    return `${formatted} WAT`;
  } catch {
    return date.toLocaleString();
  }
}

export function formatWatDateOnly(
  value: TimestampLike | null | undefined,
  emptyLabel = 'Not specified'
): string {
  const date = toDateValue(value);
  if (!date) {
    return emptyLabel;
  }
  try {
    return new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export function toWatDatetimeInputValue(
  value: TimestampLike | null | undefined
): string {
  const date = toDateValue(value);
  if (!date) {
    return '';
  }
  // Africa/Lagos is UTC+1 year-round with no DST
  const watDate = new Date(date.getTime() + 60 * 60 * 1000);
  const year = watDate.getUTCFullYear();
  const month = String(watDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(watDate.getUTCDate()).padStart(2, '0');
  const hours = String(watDate.getUTCHours()).padStart(2, '0');
  const minutes = String(watDate.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function parseWatDatetimeInputValue(raw: string): Date | null {
  const clean = raw.trim();
  if (!clean) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(clean);
  if (!match) {
    return null;
  }
  const [, yearStr, monthStr, dayStr, hourStr, minuteStr] = match;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  // Interpret entered time in Africa/Lagos (UTC+1)
  const utcMs = Date.UTC(year, month - 1, day, hour - 1, minute, 0, 0);
  const parsed = new Date(utcMs);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  // Guard against calendar rollover (e.g., Feb 30 -> Mar 2)
  const roundTrip = toWatDatetimeInputValue(parsed);
  if (roundTrip !== clean) {
    return null;
  }
  return parsed;
}

export function validateRegistrationUrl(raw: string): string | null {
  const clean = raw.trim();
  if (clean.length < OPP_URL_MIN_LENGTH) {
    return `Registration URL must be at least ${OPP_URL_MIN_LENGTH} characters and start with https://.`;
  }
  if (clean.length > OPP_URL_MAX_LENGTH) {
    return `Registration URL must be ${OPP_URL_MAX_LENGTH} characters or fewer.`;
  }
  if (!/^https:\/\/.*/.test(clean)) {
    return 'Registration URL must begin with https:// (HTTP and script URLs are not permitted).';
  }
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') {
      return 'Registration URL must use the HTTPS protocol.';
    }
    if (parsed.username || parsed.password) {
      return 'Registration URL must not embed username or password credentials.';
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return 'Enter a valid external HTTPS domain for the registration URL.';
    }
    return null;
  } catch {
    return 'Enter a valid HTTPS registration URL.';
  }
}

export function extractSafeHttpsDomain(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  const clean = rawUrl.trim();
  if (validateRegistrationUrl(clean) !== null) {
    return null;
  }
  try {
    return new URL(clean).hostname;
  } catch {
    return null;
  }
}

export function validateOrganisationInput(input: OrganisationFormInput): {
  name?: string;
  description?: string;
} {
  const errors: { name?: string; description?: string } = {};
  const cleanName = normalizeText(input.name);
  const cleanDesc = normalizeMultilineText(input.description);

  if (cleanName.length < ORG_NAME_MIN_LENGTH) {
    errors.name = `Organisation name must be at least ${ORG_NAME_MIN_LENGTH} characters.`;
  } else if (cleanName.length > ORG_NAME_MAX_LENGTH) {
    errors.name = `Organisation name must be ${ORG_NAME_MAX_LENGTH} characters or fewer.`;
  }

  if (cleanDesc.length < ORG_DESCRIPTION_MIN_LENGTH) {
    errors.description = 'Organisation description is required.';
  } else if (cleanDesc.length > ORG_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Organisation description must be ${ORG_DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }

  return errors;
}

export function validateOrganisationDescriptionUpdate(description: string): string | null {
  const cleanDesc = normalizeMultilineText(description);
  if (cleanDesc.length < ORG_DESCRIPTION_MIN_LENGTH) {
    return 'Organisation description is required.';
  }
  if (cleanDesc.length > ORG_DESCRIPTION_MAX_LENGTH) {
    return `Organisation description must be ${ORG_DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

export type OpportunityValidationErrors = Partial<
  Record<keyof OpportunityFormInput, string>
>;

export function validateOpportunityInput(
  input: OpportunityFormInput
): OpportunityValidationErrors {
  const errors: OpportunityValidationErrors = {};

  const cleanTitle = normalizeText(input.title);
  if (cleanTitle.length < OPP_TITLE_MIN_LENGTH) {
    errors.title = `Title must be at least ${OPP_TITLE_MIN_LENGTH} characters.`;
  } else if (cleanTitle.length > OPP_TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${OPP_TITLE_MAX_LENGTH} characters or fewer.`;
  }

  const cleanDesc = normalizeMultilineText(input.description);
  if (cleanDesc.length < OPP_DESCRIPTION_MIN_LENGTH) {
    errors.description = `Description must be at least ${OPP_DESCRIPTION_MIN_LENGTH} characters.`;
  } else if (cleanDesc.length > OPP_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be ${OPP_DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }

  if (!input.organiserId.trim()) {
    errors.organiserId = 'Select an organisation profile before saving.';
  }

  if (!VALID_OPPORTUNITY_CATEGORIES.has(input.category)) {
    errors.category = 'Select a valid starting category.';
  }

  const cleanType = normalizeText(input.type);
  if (cleanType.length < OPP_TYPE_MIN_LENGTH) {
    errors.type = `Opportunity type must be at least ${OPP_TYPE_MIN_LENGTH} characters.`;
  } else if (cleanType.length > OPP_TYPE_MAX_LENGTH) {
    errors.type = `Opportunity type must be ${OPP_TYPE_MAX_LENGTH} characters or fewer.`;
  }

  if (!VALID_OPPORTUNITY_FORMATS.has(input.format)) {
    errors.format = 'Select an attendance format.';
  }

  const cleanEligibility = normalizeText(input.eligibility);
  if (cleanEligibility.length < OPP_ELIGIBILITY_MIN_LENGTH) {
    errors.eligibility = `Eligibility must be at least ${OPP_ELIGIBILITY_MIN_LENGTH} characters.`;
  } else if (cleanEligibility.length > OPP_ELIGIBILITY_MAX_LENGTH) {
    errors.eligibility = `Eligibility must be ${OPP_ELIGIBILITY_MAX_LENGTH} characters or fewer.`;
  }

  const cleanLocation = normalizeText(input.location);
  if (cleanLocation.length < OPP_LOCATION_MIN_LENGTH) {
    errors.location = `Location must be at least ${OPP_LOCATION_MIN_LENGTH} characters.`;
  } else if (cleanLocation.length > OPP_LOCATION_MAX_LENGTH) {
    errors.location = `Location must be ${OPP_LOCATION_MAX_LENGTH} characters or fewer.`;
  }

  if (input.deadline.trim().length > 0 && !parseWatDatetimeInputValue(input.deadline)) {
    errors.deadline = 'Enter a valid application deadline date and time.';
  }

  if (input.eventDate.trim().length > 0 && !parseWatDatetimeInputValue(input.eventDate)) {
    errors.eventDate = 'Enter a valid event date and time.';
  }

  const cleanCost = normalizeText(input.cost);
  if (cleanCost.length > OPP_COST_MAX_LENGTH) {
    errors.cost = `Cost must be ${OPP_COST_MAX_LENGTH} characters or fewer.`;
  }

  const urlError = validateRegistrationUrl(input.registrationUrl);
  if (urlError) {
    errors.registrationUrl = urlError;
  }

  if (!VALID_OPPORTUNITY_STATUSES.has(input.status)) {
    errors.status = 'Select a valid opportunity status.';
  }

  if (!VALID_PUBLICATION_STATUSES.has(input.publicationStatus)) {
    errors.publicationStatus = 'Select a valid publication status.';
  }

  return errors;
}

export function getCategoryTitle(categoryId: string): string {
  const match = STARTING_FIELDS.find((field) => field.id === categoryId);
  if (match) {
    return match.title;
  }
  return categoryId === 'other' ? 'Other' : categoryId;
}

export function formatFormatLabel(format: OpportunityFormatValue): string {
  switch (format) {
    case 'in-person':
      return 'In-person';
    case 'hybrid':
      return 'Hybrid';
    case 'online':
      return 'Online';
  }
}

export function formatStatusLabel(status: OpportunityRecordStatus): string {
  switch (status) {
    case 'open':
      return 'Open';
    case 'upcoming':
      return 'Upcoming';
    case 'closed':
      return 'Closed';
    case 'expired':
      return 'Expired';
  }
}

export function formatPublicationLabel(status: PublicationStatus): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'published':
      return 'Published';
    case 'archived':
      return 'Archived';
  }
}

export function isCanonicalOpportunityType(value: string): boolean {
  return (CANONICAL_OPPORTUNITY_TYPES as readonly string[]).includes(value);
}

export function filterOpportunities<
  T extends Pick<
    OpportunityRecord,
    | 'title'
    | 'description'
    | 'organiserName'
    | 'eligibility'
    | 'category'
    | 'type'
    | 'format'
    | 'location'
    | 'status'
  > & { deadline?: TimestampLike | null }
>(
  items: readonly T[],
  filters: OpportunityFilterState,
  nowMs: number = Date.now()
): T[] {
  const searchTerm = filters.query.trim().toLowerCase();
  const locationTerm = filters.location.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.category !== 'all' && item.category !== filters.category) {
      return false;
    }

    if (filters.type !== 'all' && item.type.toLowerCase() !== filters.type.toLowerCase()) {
      return false;
    }

    if (filters.format !== 'all' && item.format !== filters.format) {
      return false;
    }

    if (locationTerm.length > 0) {
      const itemLocation = item.location.toLowerCase();
      if (!itemLocation.includes(locationTerm)) {
        return false;
      }
    }

    const effectiveStatus = getEffectiveOpportunityStatus(
      item.status,
      item.deadline,
      nowMs
    );

    if (filters.status === 'active') {
      if (effectiveStatus !== 'open' && effectiveStatus !== 'upcoming') {
        return false;
      }
    } else if (filters.status !== 'all' && effectiveStatus !== filters.status) {
      return false;
    }

    if (searchTerm.length > 0) {
      const haystack = [
        item.title,
        item.description,
        item.organiserName,
        item.eligibility,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchTerm)) {
        return false;
      }
    }

    return true;
  });
}
