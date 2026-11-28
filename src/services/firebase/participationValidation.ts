import {
  ExperienceReviewStatus,
  ExperienceSubmissionInput,
  ParticipationFormInput,
  ParticipationTargetType,
  ReflectionFormInput,
} from '../../types/participation';
import {
  normalizeMultilineText,
  normalizeOptionalText,
  normalizeText,
  VALID_OPPORTUNITY_CATEGORIES,
} from './opportunityValidation';

export const VALID_FIRESTORE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export const PARTICIPATION_TITLE_MIN_LENGTH = 1;
export const PARTICIPATION_TITLE_MAX_LENGTH = 160;
export const PARTICIPATION_NOTES_MAX_LENGTH = 500;

export const REFLECTION_TITLE_MIN_LENGTH = 1;
export const REFLECTION_TITLE_MAX_LENGTH = 160;
export const REFLECTION_CONTENT_MIN_LENGTH = 1;
export const REFLECTION_CONTENT_MAX_LENGTH = 5000;

export const EXPERIENCE_TITLE_MIN_LENGTH = 3;
export const EXPERIENCE_TITLE_MAX_LENGTH = 160;
export const EXPERIENCE_DESCRIPTION_MIN_LENGTH = 10;
export const EXPERIENCE_DESCRIPTION_MAX_LENGTH = 4000;

export const VALID_PARTICIPATION_TARGET_TYPES = new Set<ParticipationTargetType>([
  'opportunity',
  'experience',
]);

export function isValidFirestoreDocId(id: string): boolean {
  return typeof id === 'string' && VALID_FIRESTORE_ID_PATTERN.test(id);
}

export type ParticipationValidationErrors = Partial<
  Record<keyof ParticipationFormInput, string>
>;

export function validateParticipationInput(
  input: ParticipationFormInput
): ParticipationValidationErrors {
  const errors: ParticipationValidationErrors = {};

  if (!VALID_PARTICIPATION_TARGET_TYPES.has(input.targetType)) {
    errors.targetType = 'Select a valid participation type (opportunity or experience).';
  }

  const cleanTargetId = input.targetId.trim();
  if (!isValidFirestoreDocId(cleanTargetId)) {
    errors.targetId =
      'Target ID must contain 1–128 letters, numbers, hyphens, or underscores.';
  }

  const cleanTitle = normalizeText(input.targetTitle);
  if (cleanTitle.length < PARTICIPATION_TITLE_MIN_LENGTH) {
    errors.targetTitle = 'Enter a title for this completed activity.';
  } else if (cleanTitle.length > PARTICIPATION_TITLE_MAX_LENGTH) {
    errors.targetTitle = `Title must be ${PARTICIPATION_TITLE_MAX_LENGTH} characters or fewer.`;
  }

  const cleanNotes = normalizeMultilineText(input.notes);
  if (cleanNotes.length > PARTICIPATION_NOTES_MAX_LENGTH) {
    errors.notes = `Notes must be ${PARTICIPATION_NOTES_MAX_LENGTH} characters or fewer.`;
  }

  return errors;
}

export type ReflectionValidationErrors = Partial<
  Record<keyof ReflectionFormInput, string>
>;

export function validateReflectionInput(
  input: ReflectionFormInput
): ReflectionValidationErrors {
  const errors: ReflectionValidationErrors = {};

  const cleanTitle = normalizeText(input.title);
  if (cleanTitle.length < REFLECTION_TITLE_MIN_LENGTH) {
    errors.title = 'Enter a reflection title.';
  } else if (cleanTitle.length > REFLECTION_TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${REFLECTION_TITLE_MAX_LENGTH} characters or fewer.`;
  }

  const cleanContent = normalizeMultilineText(input.content);
  if (cleanContent.length < REFLECTION_CONTENT_MIN_LENGTH) {
    errors.content = 'Write your reflection notes before saving.';
  } else if (cleanContent.length > REFLECTION_CONTENT_MAX_LENGTH) {
    errors.content = `Reflection content must be ${REFLECTION_CONTENT_MAX_LENGTH} characters or fewer.`;
  }

  const cleanRelated = input.relatedRecordId.trim();
  if (cleanRelated.length > 0 && !isValidFirestoreDocId(cleanRelated)) {
    errors.relatedRecordId = 'Selected participation record ID is invalid.';
  }

  return errors;
}

export type ExperienceValidationErrors = Partial<
  Record<keyof ExperienceSubmissionInput, string>
>;

export function validateExperienceSubmissionInput(
  input: ExperienceSubmissionInput
): ExperienceValidationErrors {
  const errors: ExperienceValidationErrors = {};

  const cleanTitle = normalizeText(input.title);
  if (cleanTitle.length < EXPERIENCE_TITLE_MIN_LENGTH) {
    errors.title = `Title must be at least ${EXPERIENCE_TITLE_MIN_LENGTH} characters.`;
  } else if (cleanTitle.length > EXPERIENCE_TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${EXPERIENCE_TITLE_MAX_LENGTH} characters or fewer.`;
  }

  const cleanDesc = normalizeMultilineText(input.description);
  if (cleanDesc.length < EXPERIENCE_DESCRIPTION_MIN_LENGTH) {
    errors.description = `Description must be at least ${EXPERIENCE_DESCRIPTION_MIN_LENGTH} characters.`;
  } else if (cleanDesc.length > EXPERIENCE_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be ${EXPERIENCE_DESCRIPTION_MAX_LENGTH} characters or fewer.`;
  }

  if (!VALID_OPPORTUNITY_CATEGORIES.has(input.category)) {
    errors.category = 'Select a valid category.';
  }

  return errors;
}

export function normalizeParticipationNotes(raw: string): string | null {
  const clean = normalizeMultilineText(raw);
  return clean.length > 0 ? clean : null;
}

export function normalizeRelatedRecordId(raw: string): string | null {
  return normalizeOptionalText(raw);
}

export function formatExperienceReviewStatusLabel(
  status: ExperienceReviewStatus
): string {
  switch (status) {
    case 'pending':
      return 'Pending admin review';
    case 'approved':
      return 'Approved & public';
    case 'changes_requested':
      return 'Changes requested';
    case 'rejected':
      return 'Not approved';
  }
}

export function canAuthorEditExperience(status: ExperienceReviewStatus): boolean {
  return status === 'pending' || status === 'changes_requested';
}

export function canAuthorResubmitExperience(
  status: ExperienceReviewStatus
): boolean {
  return status === 'changes_requested';
}

export function canAuthorWithdrawExperience(
  status: ExperienceReviewStatus
): boolean {
  return status !== 'approved';
}
