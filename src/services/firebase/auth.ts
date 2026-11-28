import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  Unsubscribe,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth } from './app';
import { normalizeDisplayName } from './accountValidation';

let persistencePromise: Promise<void> | null = null;

async function ensureLocalPersistence(): Promise<void> {
  if (!persistencePromise) {
    persistencePromise = setPersistence(auth, browserLocalPersistence).catch(
      (error) => {
        persistencePromise = null;
        throw error;
      }
    );
  }
  await persistencePromise;
}

export function subscribeToAuthReadiness(
  onChange: (user: User | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onAuthStateChanged(
    auth,
    (user) => {
      onChange(user);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    }
  );
}

export async function registerWithEmailPassword(
  displayName: string,
  email: string,
  password: string
): Promise<User> {
  await ensureLocalPersistence();
  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );
  const cleanName = normalizeDisplayName(displayName);
  if (cleanName.length > 0) {
    try {
      await updateProfile(credential.user, { displayName: cleanName });
    } catch {
      // Auth displayName sync is best-effort; Firestore users/{uid} remains authoritative.
    }
  }
  return credential.user;
}

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  await ensureLocalPersistence();
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );
  return credential.user;
}

export async function logoutStudent(): Promise<void> {
  await signOut(auth);
}

export async function sendStudentPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function sendOptionalEmailVerification(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function reloadAuthUser(user: User): Promise<User> {
  await reload(user);
  return auth.currentUser ?? user;
}

export async function syncAuthDisplayName(
  user: User,
  displayName: string
): Promise<void> {
  const cleanName = normalizeDisplayName(displayName);
  if (cleanName.length > 0 && user.displayName !== cleanName) {
    await updateProfile(user, { displayName: cleanName });
  }
}
