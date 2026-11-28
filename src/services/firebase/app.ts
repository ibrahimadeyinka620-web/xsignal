import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  Firestore,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';

export const FIREBASE_PROJECT_META = {
  projectId: firebaseConfig.projectId,
  firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
  authDomain: firebaseConfig.authDomain,
  recaptchaSiteKey: firebaseConfig.recaptchaSiteKey,
} as const;

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(firebaseApp);

function createNamedFirestore(): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      typeof window !== 'undefined' ? { experimentalForceLongPolling: true } : {},
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  }
}

export const db: Firestore = createNamedFirestore();

if (
  import.meta.env?.DEV &&
  import.meta.env?.VITE_USE_FIREBASE_EMULATOR === 'true'
) {
  const emulatorGlobal = globalThis as {
    __campusSignalEmulatorsConnected?: boolean;
  };
  if (!emulatorGlobal.__campusSignalEmulatorsConnected) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    emulatorGlobal.__campusSignalEmulatorsConnected = true;
  }
}
