import { User } from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  NotificationPrefs,
  RoleStatus,
  StudentProfileBundle,
  UserAccount,
  UserPrivateProfile,
} from '../../types/account';
import {
  MAX_DEPARTMENT_LENGTH,
  MAX_FACULTY_LENGTH,
  MAX_LEVEL_LENGTH,
  normalizeDisplayName,
  normalizeOptionalString,
  sanitizeInterestsList,
} from './accountValidation';
import { db } from './app';
import { handleFirestoreError, OperationType } from './firestore';
import {
  createDefaultRoleStatus,
  normalizeOrganiserMarkerStatus,
} from './roleHelpers';

const pendingProfileCreations = new Map<string, Promise<void>>();

function isTransientOfflineFirestoreError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const message = error instanceof Error ? error.message : String(error);
  if (code === 'permission-denied' || message.includes('permission-denied')) {
    return false;
  }
  return (
    code === 'unavailable' ||
    message.includes('the client is offline') ||
    message.includes('Backend didn\'t respond') ||
    message.includes('unavailable')
  );
}

async function runWithOfflineRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientOfflineFirestoreError(error) || attempt === maxRetries) {
        throw error;
      }
      await enableNetwork(db).catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function awaitPendingProfileWrite(uid: string): Promise<void> {
  const pending = pendingProfileCreations.get(uid);
  if (pending) {
    try {
      await pending;
    } catch {
      // Handled by caller or recovery check below
    }
  }
}

export async function createStudentProfileBatch(
  user: User,
  displayName: string
): Promise<void> {
  const uid = user.uid;
  const cleanName = normalizeDisplayName(displayName) || 'Campus Signal Student';
  const cleanEmail = (user.email ?? '').trim();

  const writePromise = (async () => {
    const userRef = doc(db, 'users', uid);
    const privateRef = doc(db, 'users', uid, 'private', 'profile');

    const [userSnap, privateSnap] = await runWithOfflineRetry(() =>
      Promise.all([getDoc(userRef), getDoc(privateRef)])
    );

    if (userSnap.exists() && privateSnap.exists()) {
      return;
    }

    const batch = writeBatch(db);
    if (!userSnap.exists()) {
      batch.set(userRef, {
        uid,
        displayName: cleanName,
        selectedInterests: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (!privateSnap.exists()) {
      batch.set(privateRef, {
        email: cleanEmail,
        faculty: null,
        department: null,
        level: null,
        cloudAiConsent: false,
        notificationPrefs: {
          inApp: true,
          email: false,
        },
        updatedAt: serverTimestamp(),
      });
    }

    await runWithOfflineRetry(() => batch.commit(), 1);
  })();

  pendingProfileCreations.set(uid, writePromise);
  try {
    await writePromise;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  } finally {
    pendingProfileCreations.delete(uid);
  }
}

export async function ensureStudentProfileExists(user: User): Promise<void> {
  await awaitPendingProfileWrite(user.uid);
  const fallbackName =
    normalizeDisplayName(user.displayName ?? '') ||
    (user.email ? user.email.split('@')[0].slice(0, 80) : 'Campus Signal Student');

  await createStudentProfileBatch(user, fallbackName);
}

export async function fetchReadOnlyRoleMarkers(
  uid: string
): Promise<RoleStatus> {
  try {
    const [adminSnap, organiserSnap] = await runWithOfflineRetry(() =>
      Promise.all([
        getDoc(doc(db, 'admins', uid)),
        getDoc(doc(db, 'organisers', uid)),
      ])
    );

    const isAdmin = adminSnap.exists();
    const organiserStatus = organiserSnap.exists()
      ? normalizeOrganiserMarkerStatus(organiserSnap.data()?.status)
      : 'none';

    return {
      isAdmin,
      organiserStatus,
      verificationState: 'verified',
    };
  } catch (error) {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : 'Unable to verify account permissions due to a network or service error.';
    return createDefaultRoleStatus('error', message);
  }
}

export async function getStudentProfileBundle(
  uid: string
): Promise<StudentProfileBundle> {
  await awaitPendingProfileWrite(uid);

  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/profile`;

  try {
    const [userSnap, privateSnap, roleStatus] = await runWithOfflineRetry(() =>
      Promise.all([
        getDoc(doc(db, 'users', uid)),
        getDoc(doc(db, 'users', uid, 'private', 'profile')),
        fetchReadOnlyRoleMarkers(uid),
      ])
    );

    const userAccount = userSnap.exists()
      ? (userSnap.data() as UserAccount)
      : null;

    const privateProfile = privateSnap.exists()
      ? (privateSnap.data() as UserPrivateProfile)
      : null;

    return {
      userAccount,
      privateProfile,
      roleStatus,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${userPath} | ${privatePath}`);
  }
}

export async function updatePublicUserAccount(
  uid: string,
  updates: {
    displayName?: string;
    selectedInterests?: string[];
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (typeof updates.displayName === 'string') {
    payload.displayName = normalizeDisplayName(updates.displayName);
  }
  if (Array.isArray(updates.selectedInterests)) {
    payload.selectedInterests = sanitizeInterestsList(updates.selectedInterests);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updatePrivateProfile(
  uid: string,
  profile: {
    email: string;
    faculty: string | null;
    department: string | null;
    level: string | null;
    cloudAiConsent: boolean;
    notificationPrefs: NotificationPrefs;
  }
): Promise<void> {
  const faculty = profile.faculty
    ? normalizeOptionalString(profile.faculty.slice(0, MAX_FACULTY_LENGTH))
    : null;
  const department = profile.department
    ? normalizeOptionalString(profile.department.slice(0, MAX_DEPARTMENT_LENGTH))
    : null;
  const level = profile.level
    ? normalizeOptionalString(profile.level.slice(0, MAX_LEVEL_LENGTH))
    : null;

  try {
    await setDoc(doc(db, 'users', uid, 'private', 'profile'), {
      email: profile.email.trim(),
      faculty,
      department,
      level,
      cloudAiConsent: Boolean(profile.cloudAiConsent),
      notificationPrefs: {
        inApp: Boolean(profile.notificationPrefs.inApp),
        email: Boolean(profile.notificationPrefs.email),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${uid}/private/profile`
    );
  }
}
