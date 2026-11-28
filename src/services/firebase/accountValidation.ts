export const MAX_DISPLAY_NAME_LENGTH = 80;
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_INTERESTS = 20;
export const MAX_INTEREST_LENGTH = 60;
export const MAX_FACULTY_LENGTH = 120;
export const MAX_DEPARTMENT_LENGTH = 120;
export const MAX_LEVEL_LENGTH = 40;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function validateDisplayName(raw: string): string | null {
  const clean = normalizeDisplayName(raw);
  if (clean.length < 1) {
    return 'Display name is required.';
  }
  if (clean.length > MAX_DISPLAY_NAME_LENGTH) {
    return `Display name must be ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateEmail(raw: string): string | null {
  const clean = raw.trim();
  if (clean.length < 3 || !EMAIL_PATTERN.test(clean)) {
    return 'Enter a valid email address.';
  }
  if (clean.length > MAX_EMAIL_LENGTH) {
    return `Email address must be ${MAX_EMAIL_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validatePassword(raw: string): string | null {
  if (raw.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function normalizeInterestTag(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function sanitizeInterestsList(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of items) {
    if (typeof item !== 'string') {
      continue;
    }
    const clean = normalizeInterestTag(item);
    if (clean.length < 1 || clean.length > MAX_INTEREST_LENGTH) {
      continue;
    }
    const dedupeKey = clean.toLowerCase();
    if (seen.has(dedupeKey)) {
      continue;
    }
    seen.add(dedupeKey);
    result.push(clean);
    if (result.length >= MAX_INTERESTS) {
      break;
    }
  }

  return result;
}

export function validateInterestTagInput(
  raw: string,
  currentInterests: readonly string[]
): string | null {
  const clean = normalizeInterestTag(raw);
  if (clean.length < 1) {
    return 'Enter an interest topic before adding.';
  }
  if (clean.length > MAX_INTEREST_LENGTH) {
    return `Each interest must be ${MAX_INTEREST_LENGTH} characters or fewer.`;
  }
  if (currentInterests.length >= MAX_INTERESTS) {
    return `You can select up to ${MAX_INTERESTS} interests.`;
  }
  const exists = currentInterests.some(
    (item) => normalizeInterestTag(item).toLowerCase() === clean.toLowerCase()
  );
  if (exists) {
    return 'That interest is already in your list.';
  }
  return null;
}

export function normalizeOptionalString(raw: string): string | null {
  const clean = raw.trim();
  return clean.length > 0 ? clean : null;
}

export function validateOptionalAcademicField(
  raw: string,
  maxLength: number,
  fieldLabel: string
): string | null {
  const clean = raw.trim();
  if (clean.length > maxLength) {
    return `${fieldLabel} must be ${maxLength} characters or fewer.`;
  }
  return null;
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Try logging in or resetting your password.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/weak-password':
      return 'Choose a stronger password with at least 6 characters.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password did not match an active account.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact an administrator for assistance.';
    case 'auth/too-many-requests':
      return 'Too many attempts in a short time. Wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network connection error. Check your internet connection and try again.';
    case 'auth/requires-recent-login':
      return 'Please log in again before performing this action.';
    default:
      if (error instanceof Error && error.message.trim().length > 0) {
        return error.message;
      }
      return 'Authentication request failed. Please try again.';
  }
}
