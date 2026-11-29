import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { User } from 'firebase/auth';
import { AlertTriangle, Info, X } from 'lucide-react';
import { RoleStatus, UserAccount, UserPrivateProfile } from '../types/account';
import { auth, firebaseApp, FIREBASE_PROJECT_META } from '../services/firebase/app';
import {
  AppCheckStatus,
  initializeCampusSignalAppCheck,
} from '../services/firebase/appCheck';
import {
  reloadAuthUser,
  subscribeToAuthReadiness,
} from '../services/firebase/auth';
import {
  FirestoreConnectionStatus,
  testConnection,
} from '../services/firebase/firestore';
import { formatFirestoreQueryErrorMessage } from '../services/firebase/opportunities';
import {
  ensureStudentProfileExists,
  getStudentProfileBundle,
} from '../services/firebase/studentProfile';
import { createDefaultRoleStatus } from '../services/firebase/roleHelpers';

const DEFAULT_ROLE_STATUS: RoleStatus = createDefaultRoleStatus('idle');

interface FirebaseContextValue {
  projectId: string;
  firestoreDatabaseId: string;
  isAuthReady: boolean;
  currentUser: User | null;
  authRefreshTick: number;
  connectionStatus: FirestoreConnectionStatus;
  connectionError?: string;
  appCheckStatus: AppCheckStatus;
  appCheckMessage?: string;
  userAccount: UserAccount | null;
  privateProfile: UserPrivateProfile | null;
  roleStatus: RoleStatus;
  isProfileLoading: boolean;
  profileError: string | null;
  needsProfileRecovery: boolean;
  refreshProfile: () => Promise<void>;
  retryProfileInitialization: () => Promise<boolean>;
  refreshAuthUser: () => Promise<boolean>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authRefreshTick, setAuthRefreshTick] = useState(0);
  const [connectionStatus, setConnectionStatus] =
    useState<FirestoreConnectionStatus>('checking');
  const [connectionError, setConnectionError] = useState<string | undefined>();
  const [devNoticeDismissed, setDevNoticeDismissed] = useState(false);

  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [privateProfile, setPrivateProfile] =
    useState<UserPrivateProfile | null>(null);
  const [roleStatus, setRoleStatus] = useState<RoleStatus>(DEFAULT_ROLE_STATUS);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [needsProfileRecovery, setNeedsProfileRecovery] = useState(false);

  const activeUidRef = useRef<string | null>(null);

  const appCheckInit = useMemo(
    () => initializeCampusSignalAppCheck(firebaseApp),
    []
  );

  const loadStudentBundle = useCallback(async (user: User) => {
    const targetUid = user.uid;
    setIsProfileLoading(true);
    setProfileError(null);
    setRoleStatus(createDefaultRoleStatus('loading'));

    try {
      let bundle = await getStudentProfileBundle(targetUid);
      if (activeUidRef.current !== targetUid) return;

      if (!bundle.userAccount || !bundle.privateProfile) {
        await ensureStudentProfileExists(user);
        if (activeUidRef.current !== targetUid) return;
        bundle = await getStudentProfileBundle(targetUid);
        if (activeUidRef.current !== targetUid) return;
      }

      setUserAccount(bundle.userAccount);
      setPrivateProfile(bundle.privateProfile);
      setRoleStatus(bundle.roleStatus);
      setNeedsProfileRecovery(!bundle.userAccount || !bundle.privateProfile);
    } catch (error) {
      if (activeUidRef.current !== targetUid) return;
      const message = formatFirestoreQueryErrorMessage(
        error,
        'Could not load your Campus Signal profile right now.'
      );
      setProfileError(message);
      setRoleStatus(createDefaultRoleStatus('error', message));
      setNeedsProfileRecovery(true);
    } finally {
      if (activeUidRef.current === targetUid) {
        setIsProfileLoading(false);
      }
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const user = auth.currentUser ?? currentUser;
    if (!user) {
      setUserAccount(null);
      setPrivateProfile(null);
      setRoleStatus(DEFAULT_ROLE_STATUS);
      setProfileError(null);
      setNeedsProfileRecovery(false);
      return;
    }
    await loadStudentBundle(user);
  }, [currentUser, loadStudentBundle]);

  const retryProfileInitialization = useCallback(async (): Promise<boolean> => {
    const user = auth.currentUser ?? currentUser;
    if (!user) {
      return false;
    }
    const targetUid = user.uid;
    setIsProfileLoading(true);
    setProfileError(null);
    setRoleStatus(createDefaultRoleStatus('loading'));
    try {
      await ensureStudentProfileExists(user);
      if (activeUidRef.current !== targetUid) return false;
      const bundle = await getStudentProfileBundle(targetUid);
      if (activeUidRef.current !== targetUid) return false;
      setUserAccount(bundle.userAccount);
      setPrivateProfile(bundle.privateProfile);
      setRoleStatus(bundle.roleStatus);
      const incomplete = !bundle.userAccount || !bundle.privateProfile;
      setNeedsProfileRecovery(incomplete);
      return !incomplete;
    } catch (error) {
      if (activeUidRef.current !== targetUid) return false;
      const message = formatFirestoreQueryErrorMessage(
        error,
        'Could not finish saving your profile. Please retry.'
      );
      setProfileError(message);
      setRoleStatus(createDefaultRoleStatus('error', message));
      setNeedsProfileRecovery(true);
      return false;
    } finally {
      if (activeUidRef.current === targetUid) {
        setIsProfileLoading(false);
      }
    }
  }, [currentUser]);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    const user = auth.currentUser ?? currentUser;
    if (!user) {
      return false;
    }
    const reloaded = await reloadAuthUser(user);
    setCurrentUser(reloaded);
    setAuthRefreshTick((prev) => prev + 1);
    return Boolean(reloaded.emailVerified);
  }, [currentUser]);

  useEffect(() => {
    let isMounted = true;

    const unsubscribe = subscribeToAuthReadiness(
      (user) => {
        if (!isMounted) return;
        activeUidRef.current = user?.uid ?? null;
        setCurrentUser(user);
        setAuthRefreshTick((prev) => prev + 1);
        setIsAuthReady(true);

        if (!user) {
          setUserAccount(null);
          setPrivateProfile(null);
          setRoleStatus(DEFAULT_ROLE_STATUS);
          setProfileError(null);
          setNeedsProfileRecovery(false);
          setIsProfileLoading(false);
          return;
        }

        void loadStudentBundle(user);
      },
      () => {
        if (!isMounted) return;
        setIsAuthReady(true);
        setIsProfileLoading(false);
      }
    );

    testConnection().then((result) => {
      if (!isMounted) return;
      setConnectionStatus(result.status);
      setConnectionError(result.errorMessage);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [loadStudentBundle]);

  const autoRecoveredForConnRef = useRef(false);

  useEffect(() => {
    if (
      connectionStatus === 'connected' &&
      currentUser &&
      !isProfileLoading &&
      (roleStatus.verificationState === 'error' || needsProfileRecovery) &&
      !autoRecoveredForConnRef.current
    ) {
      autoRecoveredForConnRef.current = true;
      void loadStudentBundle(currentUser);
    } else if (
      roleStatus.verificationState === 'verified' &&
      !needsProfileRecovery
    ) {
      autoRecoveredForConnRef.current = false;
    }
  }, [
    connectionStatus,
    currentUser,
    isProfileLoading,
    loadStudentBundle,
    needsProfileRecovery,
    roleStatus.verificationState,
  ]);

  useEffect(() => {
    const handleOnline = () => {
      void testConnection().then((result) => {
        setConnectionStatus(result.status);
        setConnectionError(result.errorMessage);
      });
      const user = auth.currentUser ?? currentUser;
      if (user && (roleStatus.verificationState === 'error' || needsProfileRecovery)) {
        autoRecoveredForConnRef.current = false;
        void loadStudentBundle(user);
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [
    currentUser,
    loadStudentBundle,
    needsProfileRecovery,
    roleStatus.verificationState,
  ]);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      projectId: FIREBASE_PROJECT_META.projectId,
      firestoreDatabaseId: FIREBASE_PROJECT_META.firestoreDatabaseId,
      isAuthReady,
      currentUser,
      authRefreshTick,
      connectionStatus,
      connectionError,
      appCheckStatus: appCheckInit.status,
      appCheckMessage: appCheckInit.message,
      userAccount,
      privateProfile,
      roleStatus,
      isProfileLoading,
      profileError,
      needsProfileRecovery,
      refreshProfile,
      retryProfileInitialization,
      refreshAuthUser,
    }),
    [
      isAuthReady,
      currentUser,
      authRefreshTick,
      connectionStatus,
      connectionError,
      appCheckInit.status,
      appCheckInit.message,
      userAccount,
      privateProfile,
      roleStatus,
      isProfileLoading,
      profileError,
      needsProfileRecovery,
      refreshProfile,
      retryProfileInitialization,
      refreshAuthUser,
    ]
  );

  const showDevNotice =
    !devNoticeDismissed &&
    import.meta.env.DEV &&
    (appCheckInit.status === 'debug-token-pending' ||
      appCheckInit.status === 'unconfigured-dev');

  return (
    <FirebaseContext.Provider value={value}>
      {appCheckInit.status === 'misconfigured' && (
        <div
          role="alert"
          className="border-b border-[#B45309]/40 bg-[#FEF3C7] px-4 py-2.5 text-xs text-[#181B22]"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <p>
              <strong>Configuration error:</strong>{' '}
              {appCheckInit.message ||
                'Production App Check site key is missing.'}
            </p>
          </div>
        </div>
      )}

      {showDevNotice && (
        <div
          role="status"
          className="border-b border-[#E5DFD3] bg-[#F3EFE6] px-4 py-2 text-xs text-[#181B22]"
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Info
                className="h-4 w-4 shrink-0 text-[#162A4C]"
                aria-hidden="true"
              />
              <p>
                <strong>App Check (Local Dev):</strong>{' '}
                {appCheckInit.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDevNoticeDismissed(true)}
              aria-label="Dismiss App Check development notice"
              className="inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-md text-[#545A68] hover:bg-[#E5DFD3]/60 hover:text-[#181B22] transition-colors duration-150"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used within a FirebaseProvider.');
  }
  return ctx;
}
