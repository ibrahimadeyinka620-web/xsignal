import { ReactNode, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useFirebase } from '../../app/FirebaseProvider';
import { ROUTES } from '../../config/navigation';

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const {
    isAuthReady,
    currentUser,
    needsProfileRecovery,
    profileError,
    isProfileLoading,
    retryProfileInitialization,
  } = useFirebase();
  const location = useLocation();
  const [isRetrying, setIsRetrying] = useState(false);

  if (!isAuthReady) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-[#E5DFD3] bg-white p-8"
        >
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Account Session
          </p>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-[#181B22]">
            Checking authentication status...
          </h1>
          <p className="mt-2 text-sm text-[#545A68]">
            Verifying your Campus Signal session before opening this page.
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to={ROUTES.AUTH} state={{ from }} replace />;
  }

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await retryProfileInitialization();
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <>
      {needsProfileRecovery && (
        <div
          role="alert"
          className="border-b border-[#B45309]/40 bg-[#FEF3C7] px-4 py-3 text-sm text-[#181B22]"
        >
          <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Your account profile has not finished saving to Cloud Firestore.
                </p>
                {profileError && (
                  <p className="mt-0.5 text-xs text-[#545A68]">{profileError}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              disabled={isRetrying || isProfileLoading}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#162A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRetrying ? 'Saving profile...' : 'Retry profile setup'}</span>
            </button>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
