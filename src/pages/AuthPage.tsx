import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  RefreshCw,
  User as UserIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useFirebase } from '../app/FirebaseProvider';
import { ROUTES } from '../config/navigation';
import {
  mapFirebaseAuthError,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from '../services/firebase/accountValidation';
import {
  loginWithEmailPassword,
  registerWithEmailPassword,
  sendStudentPasswordReset,
} from '../services/firebase/auth';
import { getSafeReturnPath } from '../services/firebase/roleHelpers';
import { createStudentProfileBatch } from '../services/firebase/studentProfile';
import { AuthFormMode } from '../types/account';

interface AuthLocationState {
  from?: string;
}

function parseMode(raw: string | null): AuthFormMode {
  if (raw === 'register' || raw === 'reset' || raw === 'login') {
    return raw;
  }
  return 'login';
}

export function AuthPage() {
  const {
    isAuthReady,
    currentUser,
    refreshProfile,
    retryProfileInitialization,
  } = useFirebase();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialMode = parseMode(searchParams.get('mode'));
  const [mode, setMode] = useState<AuthFormMode>(initialMode);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetSentMessage, setResetSentMessage] = useState<string | null>(null);
  const [needsSignupProfileRetry, setNeedsSignupProfileRetry] = useState(false);

  const isRegisterFlowActiveRef = useRef(false);

  const returnTarget = useMemo(() => {
    const state = location.state as AuthLocationState | null;
    return getSafeReturnPath(state?.from);
  }, [location.state]);

  useEffect(() => {
    const paramMode = searchParams.get('mode');
    if (paramMode === 'register' || paramMode === 'reset' || paramMode === 'login') {
      setMode(paramMode);
    }
  }, [searchParams]);

  useEffect(() => {
    if (
      isAuthReady &&
      currentUser &&
      !isRegisterFlowActiveRef.current &&
      !needsSignupProfileRetry
    ) {
      navigate(returnTarget, { replace: true });
    }
  }, [
    isAuthReady,
    currentUser,
    needsSignupProfileRetry,
    navigate,
    returnTarget,
  ]);

  const switchMode = (nextMode: AuthFormMode) => {
    setMode(nextMode);
    setFormError(null);
    setResetSentMessage(null);
    setPassword('');
    setSearchParams({ mode: nextMode }, { replace: true });
  };

  const handleRegisterSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setResetSentMessage(null);

    const nameError = validateDisplayName(displayName);
    if (nameError) {
      setFormError(nameError);
      return;
    }

    const emailError = validateEmail(email);
    if (emailError) {
      setFormError(emailError);
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setFormError(passwordError);
      return;
    }

    setIsSubmitting(true);
    isRegisterFlowActiveRef.current = true;
    try {
      const user = await registerWithEmailPassword(displayName, email, password);

      try {
        await createStudentProfileBatch(user, displayName);
        await refreshProfile();
        setNeedsSignupProfileRetry(false);
        isRegisterFlowActiveRef.current = false;
        navigate(ROUTES.ONBOARDING, { replace: true });
      } catch {
        setNeedsSignupProfileRetry(true);
        setFormError(
          'Your Firebase account was created, but saving your initial profile in Cloud Firestore did not complete. Click below to finish saving your profile.'
        );
      }
    } catch (error) {
      isRegisterFlowActiveRef.current = false;
      setFormError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetryProfileAfterSignup = async () => {
    setIsSubmitting(true);
    setFormError(null);
    try {
      const ok = await retryProfileInitialization();
      if (ok) {
        setNeedsSignupProfileRetry(false);
        isRegisterFlowActiveRef.current = false;
        navigate(ROUTES.ONBOARDING, { replace: true });
      } else {
        setFormError(
          'Profile write still failed. Check your connection and try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setResetSentMessage(null);

    const emailError = validateEmail(email);
    if (emailError) {
      setFormError(emailError);
      return;
    }

    if (password.length < 1) {
      setFormError('Enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await loginWithEmailPassword(email, password);
      navigate(returnTarget, { replace: true });
    } catch (error) {
      setFormError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setResetSentMessage(null);

    const emailError = validateEmail(email);
    if (emailError) {
      setFormError(emailError);
      return;
    }

    setIsSubmitting(true);
    try {
      await sendStudentPasswordReset(email);
      setResetSentMessage(
        'If an account exists for that email address, a password reset link has been sent.'
      );
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/user-not-found') {
        setResetSentMessage(
          'If an account exists for that email address, a password reset link has been sent.'
        );
      } else {
        setFormError(mapFirebaseAuthError(error));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Milestone 3 · Student Account Access
          </p>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
            {mode === 'register'
              ? 'Create your Campus Signal account'
              : mode === 'reset'
                ? 'Reset your password'
                : 'Log in to Campus Signal'}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#545A68]">
            Use any valid email address to register or sign in. Institutional
            email verification is optional for the MVP—you can explore fields as
            a guest anytime or complete your optional profile later.
          </p>

          <div className="mt-8 space-y-4 border-t border-[#E5DFD3] pt-6 text-sm text-[#545A68]">
            <div>
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#181B22]">
                Quick signup, optional onboarding
              </h2>
              <p className="mt-1 leading-relaxed">
                Registration only asks for your display name, email address, and
                password. Faculty, department, level, and interests can be added
                or skipped after signup.
              </p>
            </div>
            <div>
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#181B22]">
                Role boundaries enforced on the backend
              </h2>
              <p className="mt-1 leading-relaxed">
                Student registration creates an ordinary student account.
                Organiser and administrator privileges are verified strictly
                from Cloud Firestore role records.
              </p>
            </div>
          </div>

          <div className="mt-7">
            <Link
              to={ROUTES.FIELDS}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150"
            >
              <span>Continue browsing fields as guest</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <section
            aria-label="Account authentication form"
            className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-8"
          >
            <div
              role="tablist"
              aria-label="Account actions"
              className="grid grid-cols-3 gap-1.5 rounded-md border border-[#E5DFD3] bg-[#F3EFE6]/70 p-1"
            >
              {(
                [
                  { id: 'login', label: 'Log in' },
                  { id: 'register', label: 'Create account' },
                  { id: 'reset', label: 'Reset password' },
                ] as const
              ).map((tab) => {
                const selected = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    disabled={isSubmitting || needsSignupProfileRetry}
                    onClick={() => switchMode(tab.id)}
                    className={`min-h-[44px] rounded px-3 py-2 text-xs font-semibold sm:text-sm transition-colors duration-150 ${
                      selected
                        ? 'bg-[#162A4C] text-white'
                        : 'text-[#545A68] hover:text-[#181B22]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-md border border-[#B45309]/40 bg-[#FEF3C7] p-3.5 text-sm text-[#181B22]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                  aria-hidden="true"
                />
                <p>{formError}</p>
              </div>
            )}

            {resetSentMessage && (
              <div
                role="status"
                className="mt-6 flex items-start gap-2.5 rounded-md border border-[#162A4C]/30 bg-[#F3EFE6] p-3.5 text-sm text-[#181B22]"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#162A4C]"
                  aria-hidden="true"
                />
                <p>{resetSentMessage}</p>
              </div>
            )}

            {needsSignupProfileRetry ? (
              <div className="mt-6 space-y-4">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleRetryProfileAfterSignup}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isSubmitting ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isSubmitting
                      ? 'Saving student profile...'
                      : 'Retry saving profile and continue'}
                  </span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={
                  mode === 'register'
                    ? handleRegisterSubmit
                    : mode === 'reset'
                      ? handleResetSubmit
                      : handleLoginSubmit
                }
                noValidate
                className="mt-6 space-y-5"
              >
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-display-name"
                      className="block text-sm font-semibold text-[#181B22]"
                    >
                      Display name
                    </label>
                    <p className="mt-0.5 text-xs text-[#545A68]">
                      How your name appears on your Campus Signal account.
                    </p>
                    <div className="relative mt-2">
                      <UserIcon
                        className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#545A68]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-display-name"
                        name="displayName"
                        type="text"
                        autoComplete="name"
                        required
                        maxLength={MAX_DISPLAY_NAME_LENGTH}
                        value={displayName}
                        onChange={(event) => setDisplayName(event.target.value)}
                        placeholder="e.g., Adeola Ogunleye"
                        className="min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] pr-3.5 pl-10 py-2 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-semibold text-[#181B22]"
                  >
                    Email address
                  </label>
                  <div className="relative mt-2">
                    <Mail
                      className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#545A68]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={MAX_EMAIL_LENGTH}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] pr-3.5 pl-10 py-2 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="auth-password"
                        className="block text-sm font-semibold text-[#181B22]"
                      >
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-xs font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative mt-2">
                      <Lock
                        className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#545A68]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          mode === 'register' ? 'new-password' : 'current-password'
                        }
                        required
                        minLength={6}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder={
                          mode === 'register'
                            ? 'At least 6 characters'
                            : 'Enter your password'
                        }
                        className="min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] pr-12 pl-10 py-2 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] items-center justify-center rounded-r-md text-[#545A68] hover:text-[#181B22]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
                >
                  <span>
                    {isSubmitting
                      ? mode === 'register'
                        ? 'Creating account...'
                        : mode === 'reset'
                          ? 'Sending reset link...'
                          : 'Logging in...'
                      : mode === 'register'
                        ? 'Create account & continue'
                        : mode === 'reset'
                          ? 'Send password reset email'
                          : 'Log in'}
                  </span>
                  {!isSubmitting && (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
