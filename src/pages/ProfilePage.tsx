import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useFirebase } from '../app/FirebaseProvider';
import { InterestSelector } from '../components/account/InterestSelector';
import { ROUTES } from '../config/navigation';
import {
  mapFirebaseAuthError,
  MAX_DEPARTMENT_LENGTH,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_FACULTY_LENGTH,
  MAX_LEVEL_LENGTH,
  normalizeOptionalString,
  validateDisplayName,
  validateOptionalAcademicField,
} from '../services/firebase/accountValidation';
import {
  logoutStudent,
  sendOptionalEmailVerification,
  syncAuthDisplayName,
} from '../services/firebase/auth';
import { formatFirestoreQueryErrorMessage } from '../services/firebase/opportunities';
import {
  updatePrivateProfile,
  updatePublicUserAccount,
} from '../services/firebase/studentProfile';
import { formatAssignedAccessSummary } from '../services/firebase/roleHelpers';

export function ProfilePage() {
  const {
    currentUser,
    userAccount,
    privateProfile,
    roleStatus,
    isProfileLoading,
    refreshProfile,
    refreshAuthUser,
  } = useFirebase();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [faculty, setFaculty] = useState('');
  const [department, setDepartment] = useState('');
  const [level, setLevel] = useState('');
  const [inAppNotifications, setInAppNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(false);
  const [cloudAiConsent, setCloudAiConsent] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const [isSendingVerification, setIsSendingVerification] = useState(false);
  const [isRefreshingVerification, setIsRefreshingVerification] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isRecheckingRoles, setIsRecheckingRoles] = useState(false);

  useEffect(() => {
    if (userAccount) {
      setDisplayName(userAccount.displayName ?? '');
      setSelectedInterests(userAccount.selectedInterests ?? []);
    } else if (currentUser?.displayName) {
      setDisplayName(currentUser.displayName);
    }

    if (privateProfile) {
      setFaculty(privateProfile.faculty ?? '');
      setDepartment(privateProfile.department ?? '');
      setLevel(privateProfile.level ?? '');
      setInAppNotifications(Boolean(privateProfile.notificationPrefs?.inApp));
      setEmailNotifications(Boolean(privateProfile.notificationPrefs?.email));
      setCloudAiConsent(Boolean(privateProfile.cloudAiConsent));
    }
  }, [userAccount, privateProfile, currentUser]);

  const assignedAccessLabel = formatAssignedAccessSummary(
    roleStatus,
    isProfileLoading
  );

  const handleRecheckRoles = async () => {
    setIsRecheckingRoles(true);
    try {
      await refreshProfile();
    } finally {
      setIsRecheckingRoles(false);
    }
  };

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!currentUser) return;

    setSaveError(null);
    setSaveSuccess(null);

    const nameError = validateDisplayName(displayName);
    if (nameError) {
      setSaveError(nameError);
      return;
    }

    const facultyError = validateOptionalAcademicField(
      faculty,
      MAX_FACULTY_LENGTH,
      'Faculty'
    );
    if (facultyError) {
      setSaveError(facultyError);
      return;
    }

    const departmentError = validateOptionalAcademicField(
      department,
      MAX_DEPARTMENT_LENGTH,
      'Department'
    );
    if (departmentError) {
      setSaveError(departmentError);
      return;
    }

    const levelError = validateOptionalAcademicField(
      level,
      MAX_LEVEL_LENGTH,
      'Academic level'
    );
    if (levelError) {
      setSaveError(levelError);
      return;
    }

    setIsSaving(true);
    try {
      await Promise.all([
        updatePublicUserAccount(currentUser.uid, {
          displayName,
          selectedInterests,
        }),
        updatePrivateProfile(currentUser.uid, {
          email: currentUser.email ?? privateProfile?.email ?? '',
          faculty: normalizeOptionalString(faculty),
          department: normalizeOptionalString(department),
          level: normalizeOptionalString(level),
          cloudAiConsent,
          notificationPrefs: {
            inApp: inAppNotifications,
            email: emailNotifications,
          },
        }),
      ]);

      try {
        await syncAuthDisplayName(currentUser, displayName);
      } catch {
        // Firestore profile remains source of truth if Auth displayName update fails.
      }

      await refreshProfile();
      setSaveSuccess('Your profile and preferences have been saved.');
    } catch (error) {
      setSaveError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not save your profile changes. Please try again.'
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendVerification = async () => {
    if (!currentUser) return;
    setVerificationError(null);
    setVerificationMessage(null);
    setIsSendingVerification(true);
    try {
      await sendOptionalEmailVerification(currentUser);
      setVerificationMessage(
        'Verification email sent. Check your inbox (and spam folder), then click "Refresh verification status".'
      );
    } catch (error) {
      setVerificationError(mapFirebaseAuthError(error));
    } finally {
      setIsSendingVerification(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerificationError(null);
    setVerificationMessage(null);
    setIsRefreshingVerification(true);
    try {
      const verified = await refreshAuthUser();
      setVerificationMessage(
        verified
          ? 'Your email address is now verified.'
          : 'Email is still marked as unverified. Verification remains optional for MVP access.'
      );
    } catch (error) {
      setVerificationError(mapFirebaseAuthError(error));
    } finally {
      setIsRefreshingVerification(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutStudent();
      navigate(ROUTES.HOME, { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const accountEmail =
    currentUser?.email || privateProfile?.email || 'No email on record';
  const isVerified = Boolean(currentUser?.emailVerified);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5DFD3] pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
          Milestone 3 · Student Profile & Controls
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
          Profile & Preferences
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#545A68]">
          Manage your public display name, optional academic details, selected
          interests, email verification, and notification controls.
        </p>
      </div>

      <section
        aria-labelledby="account-identity-heading"
        className="mt-8 rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2
              id="account-identity-heading"
              className="font-serif text-xl font-semibold text-[#181B22]"
            >
              Account & Verification
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                  Email address
                </dt>
                <dd className="mt-1 font-medium text-[#181B22] break-all">
                  {accountEmail}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                  Email verification
                </dt>
                <dd className="mt-1 font-medium text-[#181B22]">
                  {isVerified ? 'Verified' : 'Not verified (optional for MVP)'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#545A68]">
                  Assigned access
                </dt>
                <dd
                  className={`mt-1 font-medium ${
                    roleStatus.verificationState === 'error'
                      ? 'text-[#B45309]'
                      : 'text-[#162A4C]'
                  }`}
                >
                  {assignedAccessLabel}
                </dd>
                {roleStatus.verificationState === 'error' && (
                  <button
                    type="button"
                    disabled={isRecheckingRoles || isProfileLoading}
                    onClick={() => void handleRecheckRoles()}
                    className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#162A4C]/30 bg-[#FBF9F5] px-3 py-1 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isRecheckingRoles ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {isRecheckingRoles ? 'Rechecking...' : 'Retry role check'}
                    </span>
                  </button>
                )}
              </div>
            </dl>
          </div>

          {!isVerified && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={isSendingVerification}
                onClick={handleSendVerification}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#162A4C] bg-white px-4 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#162A4C] hover:text-white disabled:opacity-60 transition-colors duration-150"
              >
                <MailCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSendingVerification
                    ? 'Sending...'
                    : 'Send verification email'}
                </span>
              </button>
              <button
                type="button"
                disabled={isRefreshingVerification}
                onClick={handleRefreshVerification}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-4 py-2 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshingVerification ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh status</span>
              </button>
            </div>
          )}
        </div>

        {verificationMessage && (
          <p
            role="status"
            className="mt-4 rounded-md border border-[#162A4C]/30 bg-[#F3EFE6] px-3.5 py-2.5 text-xs font-medium text-[#181B22]"
          >
            {verificationMessage}
          </p>
        )}

        {verificationError && (
          <p
            role="alert"
            className="mt-4 rounded-md border border-[#B45309]/40 bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-medium text-[#181B22]"
          >
            {verificationError}
          </p>
        )}

        <div className="mt-5 flex items-start gap-2.5 border-t border-[#E5DFD3] pt-4 text-xs text-[#545A68]">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[#162A4C]"
            aria-hidden="true"
          />
          <p>
            Faculty, department, level, email address, and notification settings
            are stored in your private profile (<span className="font-mono">users/{'{uid}'}/private/profile</span>) and are never readable by other students or organisers. Administrator and organiser permissions are stored separately in <span className="font-mono">admins/{'{uid}'}</span> and <span className="font-mono">organisers/{'{uid}'}</span> rather than inside <span className="font-mono">users/{'{uid}'}</span>.
          </p>
        </div>
      </section>

      <form onSubmit={handleSaveProfile} noValidate className="mt-8 space-y-8">
        <section
          aria-labelledby="public-identity-heading"
          className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
        >
          <h2
            id="public-identity-heading"
            className="font-serif text-xl font-semibold text-[#181B22]"
          >
            Display Name & Optional Academic Details
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="profile-display-name"
                className="block text-sm font-semibold text-[#181B22]"
              >
                Display name
              </label>
              <input
                id="profile-display-name"
                type="text"
                required
                maxLength={MAX_DISPLAY_NAME_LENGTH}
                disabled={isSaving || isProfileLoading}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="mt-2 min-h-[44px] w-full max-w-md rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-faculty"
                className="block text-sm font-semibold text-[#181B22]"
              >
                Faculty (optional)
              </label>
              <input
                id="profile-faculty"
                type="text"
                maxLength={MAX_FACULTY_LENGTH}
                disabled={isSaving || isProfileLoading}
                value={faculty}
                onChange={(event) => setFaculty(event.target.value)}
                placeholder="e.g., Technology"
                className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
              />
            </div>

            <div>
              <label
                htmlFor="profile-department"
                className="block text-sm font-semibold text-[#181B22]"
              >
                Department (optional)
              </label>
              <input
                id="profile-department"
                type="text"
                maxLength={MAX_DEPARTMENT_LENGTH}
                disabled={isSaving || isProfileLoading}
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                placeholder="e.g., Computer Science & Engineering"
                className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
              />
            </div>

            <div>
              <label
                htmlFor="profile-level"
                className="block text-sm font-semibold text-[#181B22]"
              >
                Academic level (optional)
              </label>
              <input
                id="profile-level"
                type="text"
                maxLength={MAX_LEVEL_LENGTH}
                disabled={isSaving || isProfileLoading}
                value={level}
                onChange={(event) => setLevel(event.target.value)}
                placeholder="e.g., 300 Level"
                className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
              />
            </div>
          </div>
        </section>

        <section
          aria-labelledby="profile-interests-heading"
          className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
        >
          <h2
            id="profile-interests-heading"
            className="font-serif text-xl font-semibold text-[#181B22]"
          >
            Selected Interests
          </h2>
          <div className="mt-4">
            <InterestSelector
              selectedInterests={selectedInterests}
              onChange={setSelectedInterests}
              disabled={isSaving || isProfileLoading}
            />
          </div>
        </section>

        <section
          aria-labelledby="profile-preferences-heading"
          className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7"
        >
          <h2
            id="profile-preferences-heading"
            className="font-serif text-xl font-semibold text-[#181B22]"
          >
            Notification & AI Privacy Controls
          </h2>

          <div className="mt-5 space-y-4">
            <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={inAppNotifications}
                disabled={isSaving || isProfileLoading}
                onChange={(event) => setInAppNotifications(event.target.checked)}
                className="mt-1 h-4 w-4 accent-[#162A4C]"
              />
              <span>
                <span className="block text-sm font-semibold text-[#181B22]">
                  In-app notifications
                </span>
                <span className="block text-xs text-[#545A68]">
                  Receive updates in your Student Workspace for matching
                  opportunities, upcoming deadlines, saved item changes, and
                  experience review decisions.
                </span>
              </span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={emailNotifications}
                disabled={isSaving || isProfileLoading}
                onChange={(event) => setEmailNotifications(event.target.checked)}
                className="mt-1 h-4 w-4 accent-[#162A4C]"
              />
              <span>
                <span className="block text-sm font-semibold text-[#181B22]">
                  Email notifications
                </span>
                <span className="block text-xs text-[#545A68]">
                  Opt in to transactional email summaries delivered by Campus
                  Signal Cloud Functions when Resend delivery is configured.
                </span>
              </span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-start gap-3 border-t border-[#E5DFD3] pt-4">
              <input
                type="checkbox"
                checked={cloudAiConsent}
                disabled={isSaving || isProfileLoading}
                onChange={(event) => setCloudAiConsent(event.target.checked)}
                className="mt-1 h-4 w-4 accent-[#162A4C]"
              />
              <span>
                <span className="block text-sm font-semibold text-[#181B22]">
                  Cloud AI fallback consent
                </span>
                <span className="block text-xs text-[#545A68]">
                  Campus Signal prefers on-device browser inference first. Keep
                  this unchecked to enforce on-device-only mode unless you
                  explicitly consent to cloud fallback.
                </span>
              </span>
            </label>
          </div>

          {saveError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 rounded-md border border-[#B45309]/40 bg-[#FEF3C7] p-3.5 text-sm text-[#181B22]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                aria-hidden="true"
              />
              <p>{saveError}</p>
            </div>
          )}

          {saveSuccess && (
            <div
              role="status"
              className="mt-6 flex items-start gap-2.5 rounded-md border border-[#162A4C]/30 bg-[#F3EFE6] p-3.5 text-sm text-[#181B22]"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[#162A4C]"
                aria-hidden="true"
              />
              <p>{saveSuccess}</p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5DFD3] pt-6">
            <button
              type="submit"
              disabled={isSaving || isProfileLoading}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#162A4C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] disabled:opacity-60 transition-colors duration-150"
            >
              {isSaving ? 'Saving changes...' : 'Save profile changes'}
            </button>

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
