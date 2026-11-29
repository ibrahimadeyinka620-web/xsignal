import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Settings,
  Sparkles,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useFirebase } from '../app/FirebaseProvider';
import { ExperienceSubmissionsSection } from '../components/workspace/ExperienceSubmissionsSection';
import { NotificationsSection } from '../components/workspace/NotificationsSection';
import { ParticipationHistorySection } from '../components/workspace/ParticipationHistorySection';
import { ReflectionsSection } from '../components/workspace/ReflectionsSection';
import { SavedAndInterestedSection } from '../components/workspace/SavedAndInterestedSection';
import { ROUTES } from '../config/navigation';
import {
  dismissNotification,
  fetchStudentNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/firebase/notifications';
import { formatFirestoreQueryErrorMessage } from '../services/firebase/opportunities';
import {
  createExperienceSubmission,
  createParticipationRecord,
  createStudentReflection,
  deleteExperienceSubmission,
  deleteParticipationRecord,
  deleteStudentReflection,
  fetchInterestedOpportunities,
  fetchParticipationRecords,
  fetchSavedOpportunities,
  fetchStudentExperiences,
  fetchStudentReflections,
  resolveAccessibleOpportunitiesMap,
  unmarkOpportunityInterested,
  unsaveOpportunity,
  updateExperienceSubmission,
  updateParticipationRecord,
  updateStudentReflection,
} from '../services/firebase/participation';
import { OpportunityRecord } from '../types/opportunity';
import { StudentNotificationRecord } from '../types/notification';
import {
  ExperienceSubmissionInput,
  ExperienceSubmissionRecord,
  InterestedOpportunityRecord,
  ParticipationFormInput,
  ParticipationRecord,
  ReflectionFormInput,
  SavedOpportunityRecord,
  StudentReflectionRecord,
} from '../types/participation';

export function WorkspacePage() {
  const { currentUser, userAccount, privateProfile, roleStatus, isProfileLoading } =
    useFirebase();
  const location = useLocation();

  const [savedItems, setSavedItems] = useState<SavedOpportunityRecord[]>([]);
  const [interestedItems, setInterestedItems] = useState<
    InterestedOpportunityRecord[]
  >([]);
  const [opportunityMap, setOpportunityMap] = useState<
    Record<string, OpportunityRecord | null>
  >({});
  const [participationRecords, setParticipationRecords] = useState<
    ParticipationRecord[]
  >([]);
  const [reflections, setReflections] = useState<StudentReflectionRecord[]>([]);
  const [experiences, setExperiences] = useState<ExperienceSubmissionRecord[]>(
    []
  );
  const [notifications, setNotifications] = useState<
    StudentNotificationRecord[]
  >([]);

  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    if (!currentUser) {
      setIsWorkspaceLoading(false);
      return;
    }

    setIsWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const [saved, interested, records, refls, exps, notifs] =
        await Promise.all([
          fetchSavedOpportunities(currentUser.uid),
          fetchInterestedOpportunities(currentUser.uid),
          fetchParticipationRecords(currentUser.uid),
          fetchStudentReflections(currentUser.uid),
          fetchStudentExperiences(currentUser.uid),
          fetchStudentNotifications(currentUser.uid),
        ]);

      const resolvedMap = await resolveAccessibleOpportunitiesMap([
        ...saved.map((item) => item.opportunityId),
        ...interested.map((item) => item.opportunityId),
      ]);

      setSavedItems(saved);
      setInterestedItems(interested);
      setOpportunityMap(resolvedMap);
      setParticipationRecords(records);
      setReflections(refls);
      setExperiences(exps);
      setNotifications(notifs);
    } catch (error) {
      setWorkspaceError(
        formatFirestoreQueryErrorMessage(
          error,
          'Unable to load your Student Workspace records right now.'
        )
      );
    } finally {
      setIsWorkspaceLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (!isWorkspaceLoading && location.hash === '#notifications') {
      document.getElementById('notifications')?.scrollIntoView({
        behavior: 'smooth',
      });
    }
  }, [isWorkspaceLoading, location.hash]);

  const handleRemoveSaved = async (opportunityId: string) => {
    if (!currentUser) return;
    setBusyKey(`unsave:${opportunityId}`);
    setWorkspaceNotice(null);
    try {
      await unsaveOpportunity(currentUser.uid, opportunityId);
      setSavedItems((prev) =>
        prev.filter((item) => item.opportunityId !== opportunityId)
      );
      setWorkspaceNotice('Removed opportunity from saved bookmarks.');
    } catch (error) {
      setWorkspaceError(
        formatFirestoreQueryErrorMessage(error, 'Could not remove saved item.')
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveInterested = async (opportunityId: string) => {
    if (!currentUser) return;
    setBusyKey(`uninterest:${opportunityId}`);
    setWorkspaceNotice(null);
    try {
      await unmarkOpportunityInterested(currentUser.uid, opportunityId);
      setInterestedItems((prev) =>
        prev.filter((item) => item.opportunityId !== opportunityId)
      );
      setWorkspaceNotice('Removed interested marker.');
    } catch (error) {
      setWorkspaceError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not remove interested marker.'
        )
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleLogCompletedOpportunity = async (
    opportunity: OpportunityRecord
  ) => {
    if (!currentUser) return;
    setBusyKey(`complete:${opportunity.id}`);
    setWorkspaceNotice(null);
    try {
      await createParticipationRecord(currentUser.uid, {
        targetType: 'opportunity',
        targetId: opportunity.id,
        targetTitle: opportunity.title,
        notes: '',
      });
      const updatedRecords = await fetchParticipationRecords(currentUser.uid);
      setParticipationRecords(updatedRecords);
      setWorkspaceNotice(
        `Logged self-reported completion for "${opportunity.title}".`
      );
    } catch (error) {
      setWorkspaceError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not record completion.'
        )
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateParticipation = async (input: ParticipationFormInput) => {
    if (!currentUser) return;
    await createParticipationRecord(currentUser.uid, input);
    setParticipationRecords(await fetchParticipationRecords(currentUser.uid));
    setWorkspaceNotice('Self-reported completion record saved privately.');
  };

  const handleUpdateParticipation = async (
    recordId: string,
    updates: { targetTitle: string; notes: string }
  ) => {
    if (!currentUser) return;
    await updateParticipationRecord(currentUser.uid, recordId, updates);
    setParticipationRecords(await fetchParticipationRecords(currentUser.uid));
    setWorkspaceNotice('Completion record updated.');
  };

  const handleDeleteParticipation = async (recordId: string) => {
    if (!currentUser) return;
    await deleteParticipationRecord(currentUser.uid, recordId);
    setParticipationRecords((prev) =>
      prev.filter((item) => item.id !== recordId)
    );
    setWorkspaceNotice('Completion record deleted.');
  };

  const handleCreateReflection = async (input: ReflectionFormInput) => {
    if (!currentUser) return;
    await createStudentReflection(currentUser.uid, input);
    setReflections(await fetchStudentReflections(currentUser.uid));
    setWorkspaceNotice('Private reflection saved.');
  };

  const handleUpdateReflection = async (
    reflectionId: string,
    input: ReflectionFormInput
  ) => {
    if (!currentUser) return;
    await updateStudentReflection(currentUser.uid, reflectionId, input);
    setReflections(await fetchStudentReflections(currentUser.uid));
    setWorkspaceNotice('Private reflection updated.');
  };

  const handleDeleteReflection = async (reflectionId: string) => {
    if (!currentUser) return;
    await deleteStudentReflection(currentUser.uid, reflectionId);
    setReflections((prev) => prev.filter((item) => item.id !== reflectionId));
    setWorkspaceNotice('Private reflection deleted.');
  };

  const handleCreateExperience = async (input: ExperienceSubmissionInput) => {
    if (!currentUser) return;
    await createExperienceSubmission(currentUser.uid, input);
    setExperiences(await fetchStudentExperiences(currentUser.uid));
    setWorkspaceNotice(
      'Experience submitted as pending. It remains private until an administrator approves it.'
    );
  };

  const handleUpdateExperience = async (
    experienceId: string,
    input: ExperienceSubmissionInput,
    options?: { resubmitForReview?: boolean }
  ) => {
    if (!currentUser) return;
    await updateExperienceSubmission(experienceId, input, options);
    setExperiences(await fetchStudentExperiences(currentUser.uid));
    setWorkspaceNotice(
      options?.resubmitForReview
        ? 'Experience updated and resubmitted for administrator review.'
        : 'Experience submission updated.'
    );
  };

  const handleDeleteExperience = async (experienceId: string) => {
    if (!currentUser) return;
    await deleteExperienceSubmission(experienceId);
    setExperiences((prev) => prev.filter((item) => item.id !== experienceId));
    setWorkspaceNotice('Experience submission withdrawn.');
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    if (!currentUser) return;
    setBusyKey(`notif:read:${notificationId}`);
    try {
      await markNotificationAsRead(currentUser.uid, notificationId);
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notificationId ? { ...item, read: true } : item
        )
      );
    } catch (error) {
      setWorkspaceError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not mark notification as read.'
        )
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!currentUser) return;
    const unreadIds = notifications
      .filter((item) => !item.read)
      .map((item) => item.id);
    if (unreadIds.length === 0) return;

    setBusyKey('notif:mark-all');
    try {
      await markAllNotificationsAsRead(currentUser.uid, unreadIds);
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      setWorkspaceNotice('All notifications marked as read.');
    } catch (error) {
      setWorkspaceError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not update notifications.'
        )
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDismissNotification = async (notificationId: string) => {
    if (!currentUser) return;
    setBusyKey(`notif:dismiss:${notificationId}`);
    try {
      await dismissNotification(currentUser.uid, notificationId);
      setNotifications((prev) =>
        prev.filter((item) => item.id !== notificationId)
      );
      setWorkspaceNotice('Notification dismissed.');
    } catch (error) {
      setWorkspaceError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not dismiss notification.'
        )
      );
    } finally {
      setBusyKey(null);
    }
  };

  const displayName =
    userAccount?.displayName ||
    currentUser?.displayName ||
    'Campus Signal Student';
  const interests = userAccount?.selectedInterests ?? [];
  const isVerified = Boolean(currentUser?.emailVerified);
  const hasAcademicInfo = Boolean(
    privateProfile?.faculty || privateProfile?.department || privateProfile?.level
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5DFD3] pb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Milestones 5 & 7 · Private Student Workspace
          </p>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
            Welcome back, {displayName}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#545A68]">
            Manage your notifications, saved opportunities, private interest
            markers, self-reported completion records, experience submissions,
            and strictly private reflections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={ROUTES.DISCOVER}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#162A4C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Hybrid AI Discovery</span>
          </Link>
          <Link
            to={ROUTES.PROFILE}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>Edit Profile & Interests</span>
          </Link>
        </div>
      </div>

      {(!isVerified || !hasAcademicInfo) && !isProfileLoading && (
        <div className="mt-6 rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/60 p-4 text-sm text-[#545A68] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            {!isVerified && (
              <p>
                <strong className="text-[#181B22]">
                  Email verification is optional for MVP access:
                </strong>{' '}
                you can send or refresh verification anytime in your profile.
              </p>
            )}
            {!hasAcademicInfo && (
              <p>
                <strong className="text-[#181B22]">
                  Academic details are optional:
                </strong>{' '}
                add your faculty, department, or level whenever you choose.
              </p>
            )}
          </div>
          <Link
            to={ROUTES.PROFILE}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] whitespace-nowrap shrink-0"
          >
            <span>Open Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {workspaceError && (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 rounded-lg border border-[#B45309]/40 bg-[#FEF3C7]/50 p-4 text-sm text-[#181B22] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <p>{workspaceError}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadWorkspaceData()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {workspaceNotice && (
        <div
          role="status"
          className="mt-6 rounded-md border border-[#162A4C]/30 bg-[#F3EFE6] p-3.5 text-xs font-medium text-[#181B22]"
        >
          {workspaceNotice}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section
          aria-labelledby="workspace-interests-heading"
          className="rounded-lg border border-[#E5DFD3] bg-white p-6 sm:p-7 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-4">
            <h2
              id="workspace-interests-heading"
              className="font-serif text-xl font-semibold text-[#181B22]"
            >
              Your Exploration Interests
            </h2>
            <Link
              to={ROUTES.ONBOARDING}
              className="text-xs font-semibold text-[#162A4C] hover:text-[#B45309]"
            >
              Update interests
            </Link>
          </div>

          {interests.length > 0 ? (
            <ul className="mt-5 grid grid-cols-1 gap-2.5 border-t border-[#E5DFD3] pt-5 sm:grid-cols-2">
              {interests.map((interest) => (
                <li
                  key={interest}
                  className="rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3.5 py-2.5 text-sm font-medium text-[#181B22]"
                >
                  {interest}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 border-t border-[#E5DFD3] pt-5">
              <p className="text-sm leading-relaxed text-[#545A68]">
                No interests saved yet. Selecting topics is always optional—you
                can browse all seven starting fields freely or explore ideas
                with Hybrid AI.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  to={ROUTES.ONBOARDING}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150"
                >
                  <span>Choose interests</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to={ROUTES.FIELDS}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] transition-colors duration-150"
                >
                  <span>Browse Fields</span>
                </Link>
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-6 lg:col-span-5">
          <section
            aria-labelledby="workspace-privacy-summary"
            className="rounded-lg border border-[#E5DFD3] bg-[#F3EFE6]/50 p-6"
          >
            <h2
              id="workspace-privacy-summary"
              className="font-serif text-xl font-semibold text-[#181B22]"
            >
              Privacy & Control Guarantees
            </h2>
            <ul className="mt-4 space-y-2.5 border-t border-[#E5DFD3] pt-4 text-xs leading-relaxed text-[#545A68]">
              <li>
                <strong className="text-[#181B22]">Private records:</strong>{' '}
                saved bookmarks, interested markers, completion logs, and
                reflections are accessible strictly to you.
              </li>
              <li>
                <strong className="text-[#181B22]">
                  Self-reported completions:
                </strong>{' '}
                completion records help you track personal progress and are not
                independently verified.
              </li>
              <li>
                <strong className="text-[#181B22]">Cloud AI consent:</strong>{' '}
                currently{' '}
                <strong className="text-[#162A4C]">
                  {privateProfile?.cloudAiConsent ? 'Enabled' : 'Disabled'}
                </strong>{' '}
                (configurable in{' '}
                <Link to={ROUTES.PROFILE} className="underline">
                  Profile
                </Link>
                ).
              </li>
            </ul>
          </section>

          {(roleStatus.organiserStatus === 'active' || roleStatus.isAdmin) && (
            <section
              aria-labelledby="role-portals-heading"
              className="rounded-lg border border-[#162A4C]/30 bg-white p-6"
            >
              <h2
                id="role-portals-heading"
                className="font-serif text-lg font-semibold text-[#181B22]"
              >
                Assigned Role Portals
              </h2>
              <div className="mt-4 flex flex-col gap-2.5">
                {roleStatus.organiserStatus === 'active' && (
                  <Link
                    to={ROUTES.ORGANISER}
                    className="inline-flex min-h-[44px] items-center justify-between rounded-md border border-[#E5DFD3] px-4 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
                  >
                    <span>Open Organiser Portal</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
                {roleStatus.isAdmin && (
                  <Link
                    to={ROUTES.ADMIN}
                    className="inline-flex min-h-[44px] items-center justify-between rounded-md border border-[#E5DFD3] px-4 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
                  >
                    <span>Open Admin & Moderation</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </section>
          )}
        </aside>
      </div>

      {isWorkspaceLoading ? (
        <div className="mt-10 space-y-6">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-40 rounded-lg border border-[#E5DFD3] bg-white p-6"
            >
              <div className="h-5 w-48 rounded bg-[#F3EFE6]" />
              <div className="mt-4 h-4 w-full rounded bg-[#F3EFE6]" />
              <div className="mt-2 h-4 w-2/3 rounded bg-[#F3EFE6]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-10 space-y-10">
          <NotificationsSection
            notifications={notifications}
            inAppEnabled={Boolean(privateProfile?.notificationPrefs?.inApp)}
            emailEnabled={Boolean(privateProfile?.notificationPrefs?.email)}
            busyKey={busyKey}
            onMarkRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onDismiss={handleDismissNotification}
          />

          <SavedAndInterestedSection
            savedItems={savedItems}
            interestedItems={interestedItems}
            opportunityMap={opportunityMap}
            busyKey={busyKey}
            onRemoveSaved={handleRemoveSaved}
            onRemoveInterested={handleRemoveInterested}
            onLogCompleted={handleLogCompletedOpportunity}
          />

          <ParticipationHistorySection
            records={participationRecords}
            onCreateRecord={handleCreateParticipation}
            onUpdateRecord={handleUpdateParticipation}
            onDeleteRecord={handleDeleteParticipation}
          />

          <ReflectionsSection
            reflections={reflections}
            participationRecords={participationRecords}
            onCreateReflection={handleCreateReflection}
            onUpdateReflection={handleUpdateReflection}
            onDeleteReflection={handleDeleteReflection}
          />

          <ExperienceSubmissionsSection
            submissions={experiences}
            onCreateSubmission={handleCreateExperience}
            onUpdateSubmission={handleUpdateExperience}
            onDeleteSubmission={handleDeleteExperience}
          />
        </div>
      )}
    </div>
  );
}
