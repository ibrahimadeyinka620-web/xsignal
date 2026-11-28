import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFirebase } from '../app/FirebaseProvider';
import { AuditLogPanel } from '../components/admin/AuditLogPanel';
import { ExperienceModerationPanel } from '../components/admin/ExperienceModerationPanel';
import { OrganiserAccessPanel } from '../components/admin/OrganiserAccessPanel';
import { OrganisationVerificationPanel } from '../components/admin/OrganisationVerificationPanel';
import { ReportsModerationPanel } from '../components/admin/ReportsModerationPanel';
import { OpportunityEditorForm } from '../components/organiser/OpportunityEditorForm';
import { OrganisationManager } from '../components/organiser/OrganisationManager';
import { OrganiserListingsPanel } from '../components/organiser/OrganiserListingsPanel';
import { ROUTES } from '../config/navigation';
import {
  fetchAdminAuditLogs,
  fetchAdminExperiences,
  fetchAdminOrganisations,
  fetchAdminOrganisers,
  fetchAdminReports,
} from '../services/firebase/admin';
import {
  fetchOrganiserOpportunities,
  formatFirestoreQueryErrorMessage,
} from '../services/firebase/opportunities';
import { getOwnedOrganisations } from '../services/firebase/organisations';
import {
  AdminAuditLogRecord,
  ContentReportRecord,
  OrganiserMarkerRecord,
} from '../types/notification';
import { OpportunityRecord, OrganisationRecord } from '../types/opportunity';
import { ExperienceSubmissionRecord } from '../types/participation';

export function OrganiserPortalPage() {
  const { userAccount, currentUser } = useFirebase();
  const uid = currentUser?.uid ?? '';
  const displayName =
    userAccount?.displayName || currentUser?.displayName || 'Organiser';

  const [organisations, setOrganisations] = useState<OrganisationRecord[]>([]);
  const [orgLoading, setOrgLoading] = useState(true);
  const [orgError, setOrgError] = useState<string | null>(null);

  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>([]);
  const [oppLoading, setOppLoading] = useState(true);
  const [oppError, setOppError] = useState<string | null>(null);

  const [editingOpportunity, setEditingOpportunity] =
    useState<OpportunityRecord | null>(null);
  const [portalFeedback, setPortalFeedback] = useState<string | null>(null);

  const editorSectionRef = useRef<HTMLDivElement>(null);

  const loadOrganisations = useCallback(async () => {
    if (!uid) return;
    setOrgLoading(true);
    setOrgError(null);
    try {
      const owned = await getOwnedOrganisations(uid);
      setOrganisations(owned);
    } catch (error) {
      setOrgError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not load your organisation profile.'
        )
      );
    } finally {
      setOrgLoading(false);
    }
  }, [uid]);

  const loadOpportunities = useCallback(async () => {
    if (!uid) return;
    setOppLoading(true);
    setOppError(null);
    try {
      const list = await fetchOrganiserOpportunities(uid);
      setOpportunities(list);
    } catch (error) {
      setOppError(
        formatFirestoreQueryErrorMessage(
          error,
          'Could not load your published or draft opportunities.'
        )
      );
    } finally {
      setOppLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadOrganisations();
    void loadOpportunities();
  }, [loadOrganisations, loadOpportunities]);

  const ownedOrg = organisations[0] ?? null;

  const handleSavedOpportunity = async (message: string) => {
    setPortalFeedback(message);
    setEditingOpportunity(null);
    await loadOpportunities();
  };

  const handleListingsChanged = async (message: string) => {
    setPortalFeedback(message);
    if (
      editingOpportunity &&
      message.startsWith(`Deleted "${editingOpportunity.title}"`)
    ) {
      setEditingOpportunity(null);
    }
    await loadOpportunities();
  };

  const handleEditOpportunity = (opportunity: OpportunityRecord) => {
    setPortalFeedback(null);
    setEditingOpportunity(opportunity);
    editorSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5DFD3] pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
          Milestone 4 Active · Organiser Publishing Portal
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
          Organiser Portal
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#545A68]">
          Signed in as active organiser <strong>{displayName}</strong>. Manage
          your organisation profile and publish campus opportunities with clear
          attribution and official external registration links.
        </p>
      </div>

      {portalFeedback && (
        <div
          role="status"
          className="mt-6 flex items-center gap-2.5 rounded-lg border border-[#162A4C]/30 bg-white p-4 text-sm font-medium text-[#162A4C]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{portalFeedback}</span>
        </div>
      )}

      <div className="mt-8 space-y-8">
        <OrganisationManager
          uid={uid}
          organisations={organisations}
          isLoading={orgLoading}
          errorMessage={orgError}
          onRetry={() => void loadOrganisations()}
          onOrganisationChanged={loadOrganisations}
        />

        {ownedOrg && (
          <div ref={editorSectionRef}>
            <OpportunityEditorForm
              uid={uid}
              organisation={ownedOrg}
              editingOpportunity={editingOpportunity}
              onCancelEdit={() => setEditingOpportunity(null)}
              onSaved={handleSavedOpportunity}
            />
          </div>
        )}

        {ownedOrg && (
          <OrganiserListingsPanel
            opportunities={opportunities}
            isLoading={oppLoading}
            errorMessage={oppError}
            editingOpportunityId={editingOpportunity?.id ?? null}
            onRetry={() => void loadOpportunities()}
            onEdit={handleEditOpportunity}
            onChanged={handleListingsChanged}
          />
        )}
      </div>

      <div className="mt-8 flex flex-wrap gap-4 border-t border-[#E5DFD3] pt-8">
        <Link
          to={ROUTES.OPPORTUNITIES}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150"
        >
          <span>View Public Directory</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          to={ROUTES.WORKSPACE}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] transition-colors duration-150"
        >
          <span>Student Workspace</span>
        </Link>
      </div>
    </div>
  );
}

type AdminTabId =
  | 'experiences'
  | 'organisations'
  | 'reports'
  | 'organisers'
  | 'audit';

export function AdminPortalPage() {
  const { userAccount, currentUser, refreshProfile } = useFirebase();
  const adminUid = currentUser?.uid ?? '';
  const displayName =
    userAccount?.displayName || currentUser?.displayName || 'Administrator';

  const [activeTab, setActiveTab] = useState<AdminTabId>('experiences');
  const [experiences, setExperiences] = useState<ExperienceSubmissionRecord[]>(
    []
  );
  const [organisations, setOrganisations] = useState<OrganisationRecord[]>([]);
  const [reports, setReports] = useState<ContentReportRecord[]>([]);
  const [organisers, setOrganisers] = useState<OrganiserMarkerRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!adminUid) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [exps, orgs, reps, orgRoles, logs] = await Promise.all([
        fetchAdminExperiences(),
        fetchAdminOrganisations(),
        fetchAdminReports(),
        fetchAdminOrganisers(),
        fetchAdminAuditLogs(),
      ]);
      setExperiences(exps);
      setOrganisations(orgs);
      setReports(reps);
      setOrganisers(orgRoles);
      setAuditLogs(logs);
    } catch (error) {
      setErrorMsg(
        formatFirestoreQueryErrorMessage(
          error,
          'Unable to load Campus Signal moderation queues right now.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [adminUid]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleActionComplete = async (message: string) => {
    setFeedbackMsg(message);
    await Promise.all([loadAdminData(), refreshProfile()]);
  };

  const pendingExperiencesCount = experiences.filter(
    (item) => item.reviewStatus === 'pending'
  ).length;
  const unverifiedOrgsCount = organisations.filter(
    (item) => item.verificationStatus === 'unverified'
  ).length;
  const openReportsCount = reports.filter(
    (item) => item.status === 'open'
  ).length;

  const tabs: Array<{ id: AdminTabId; label: string; count?: number }> = [
    {
      id: 'experiences',
      label: 'Experiences',
      count: pendingExperiencesCount,
    },
    {
      id: 'organisations',
      label: 'Organisations',
      count: unverifiedOrgsCount,
    },
    { id: 'reports', label: 'Reports', count: openReportsCount },
    { id: 'organisers', label: 'Organisers', count: organisers.length },
    { id: 'audit', label: 'Audit Log', count: auditLogs.length },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5DFD3] pb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Milestone 7 Active · Administrator & Moderation Console
          </p>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
            Administrator & Moderation
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#545A68]">
            Signed in as administrator <strong>{displayName}</strong>. Access is
            verified against <span className="font-mono text-xs">admins/{'{uid}'}</span>{' '}
            and every moderation mutation writes an immutable audit log entry.
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void loadAdminData()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] disabled:opacity-60 shrink-0"
        >
          <RefreshCw
            className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh queues</span>
        </button>
      </div>

      {feedbackMsg && (
        <div
          role="status"
          className="mt-6 flex items-center gap-2.5 rounded-lg border border-[#162A4C]/30 bg-white p-4 text-sm font-medium text-[#162A4C]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-6 flex flex-col gap-3 rounded-lg border border-[#B45309]/40 bg-[#FEF3C7]/40 p-4 text-sm text-[#181B22] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <p>{errorMsg}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6]"
          >
            Retry
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Administrator moderation sections"
        className="mt-8 flex flex-wrap gap-2 border-b border-[#E5DFD3] pb-4"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold transition-colors duration-150 ${
                isSelected
                  ? 'border-[#162A4C] bg-[#162A4C] text-white'
                  : 'border-[#E5DFD3] bg-white text-[#181B22] hover:bg-[#F3EFE6]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isSelected ? 'text-[#F3EFE6]' : 'text-[#B45309]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        {isLoading ? (
          <div className="space-y-4">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-36 rounded-lg border border-[#E5DFD3] bg-white p-6"
              >
                <div className="h-5 w-48 rounded bg-[#F3EFE6]" />
                <div className="mt-4 h-4 w-full rounded bg-[#F3EFE6]" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {activeTab === 'experiences' && (
              <ExperienceModerationPanel
                adminUid={adminUid}
                experiences={experiences}
                onModerated={handleActionComplete}
              />
            )}
            {activeTab === 'organisations' && (
              <OrganisationVerificationPanel
                adminUid={adminUid}
                organisations={organisations}
                onUpdated={handleActionComplete}
              />
            )}
            {activeTab === 'reports' && (
              <ReportsModerationPanel
                adminUid={adminUid}
                reports={reports}
                onUpdated={handleActionComplete}
              />
            )}
            {activeTab === 'organisers' && (
              <OrganiserAccessPanel
                adminUid={adminUid}
                organisers={organisers}
                onUpdated={handleActionComplete}
              />
            )}
            {activeTab === 'audit' && <AuditLogPanel logs={auditLogs} />}
          </>
        )}
      </div>

      <div className="mt-10 flex flex-wrap gap-4 border-t border-[#E5DFD3] pt-8">
        <Link
          to={ROUTES.WORKSPACE}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150"
        >
          <span>Student Workspace</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          to={ROUTES.OPPORTUNITIES}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] transition-colors duration-150"
        >
          <span>Opportunities Directory</span>
        </Link>
      </div>
    </div>
  );
}

