import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminAuditAction,
  AdminAuditLogRecord,
  AdminAuditTargetCollection,
  ContentReportRecord,
  OrganiserMarkerRecord,
  ReportStatus,
  ReportTargetType,
} from '../../types/notification';
import {
  OpportunityRecord,
  OrganisationRecord,
  PublicationStatus,
} from '../../types/opportunity';
import {
  ExperienceSubmissionRecord,
  ExperienceReviewStatus,
} from '../../types/participation';
import { db } from './app';
import { handleFirestoreError, OperationType } from './firestore';
import {
  validateAdminAuditSummary,
  validateAdminExperienceDecision,
  validateOrganiserRoleGrantInput,
  validateReportResolutionInput,
} from './notificationAndReportValidation';
import {
  normalizeMultilineText,
  normalizeText,
} from './opportunityValidation';
import { isValidFirestoreDocId } from './participationValidation';

function mapExperience(
  id: string,
  data: Record<string, unknown>
): ExperienceSubmissionRecord {
  const createdAt =
    data.createdAt instanceof Timestamp ? data.createdAt : Timestamp.now();
  const updatedAt =
    data.updatedAt instanceof Timestamp ? data.updatedAt : createdAt;

  return {
    id,
    authorUid: String(data.authorUid ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    category: data.category as ExperienceSubmissionRecord['category'],
    reviewStatus: (data.reviewStatus as ExperienceReviewStatus) ?? 'pending',
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : null,
    reviewedAt: data.reviewedAt instanceof Timestamp ? data.reviewedAt : null,
    reviewNote: typeof data.reviewNote === 'string' ? data.reviewNote : null,
    createdAt,
    updatedAt,
  };
}

function mapOrganisation(
  id: string,
  data: Record<string, unknown>
): OrganisationRecord {
  const createdAt =
    data.createdAt instanceof Timestamp ? data.createdAt : Timestamp.now();
  const updatedAt =
    data.updatedAt instanceof Timestamp ? data.updatedAt : createdAt;

  return {
    id,
    name: String(data.name ?? ''),
    description: String(data.description ?? ''),
    ownerUid: String(data.ownerUid ?? ''),
    verificationStatus:
      data.verificationStatus === 'verified' ? 'verified' : 'unverified',
    verifiedAt: data.verifiedAt instanceof Timestamp ? data.verifiedAt : null,
    verifiedBy: typeof data.verifiedBy === 'string' ? data.verifiedBy : null,
    createdAt,
    updatedAt,
  };
}

function mapReport(
  id: string,
  data: Record<string, unknown>
): ContentReportRecord {
  const createdAt =
    data.createdAt instanceof Timestamp ? data.createdAt : Timestamp.now();
  const updatedAt =
    data.updatedAt instanceof Timestamp ? data.updatedAt : createdAt;

  return {
    id,
    reporterUid: String(data.reporterUid ?? ''),
    targetType: (data.targetType as ReportTargetType) ?? 'opportunity',
    targetId: String(data.targetId ?? ''),
    reason: String(data.reason ?? ''),
    status: (data.status as ReportStatus) ?? 'open',
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : null,
    resolutionNote:
      typeof data.resolutionNote === 'string' ? data.resolutionNote : null,
    createdAt,
    updatedAt,
  };
}

function mapOrganiserMarker(
  id: string,
  data: Record<string, unknown>
): OrganiserMarkerRecord {
  const grantedAt =
    data.grantedAt instanceof Timestamp ? data.grantedAt : Timestamp.now();
  return {
    id,
    uid: String(data.uid ?? id),
    status: data.status === 'suspended' ? 'suspended' : 'active',
    grantedBy: String(data.grantedBy ?? ''),
    grantedAt,
  };
}

function mapAuditLog(
  id: string,
  data: Record<string, unknown>
): AdminAuditLogRecord {
  const createdAt =
    data.createdAt instanceof Timestamp ? data.createdAt : Timestamp.now();
  return {
    id,
    actorUid: String(data.actorUid ?? ''),
    action: data.action as AdminAuditAction,
    targetCollection: data.targetCollection as AdminAuditTargetCollection,
    targetId: String(data.targetId ?? ''),
    summary: String(data.summary ?? ''),
    createdAt,
  };
}

function addAuditEntryToBatch(
  batch: ReturnType<typeof writeBatch>,
  options: {
    actorUid: string;
    action: AdminAuditAction;
    targetCollection: AdminAuditTargetCollection;
    targetId: string;
    summary: string;
  }
) {
  const logRef = doc(collection(db, 'adminAuditLogs'));
  batch.set(logRef, {
    actorUid: options.actorUid,
    action: options.action,
    targetCollection: options.targetCollection,
    targetId: options.targetId,
    summary: validateAdminAuditSummary(options.summary),
    createdAt: serverTimestamp(),
  });
}

export async function fetchAdminExperiences(
  maxItems = 100
): Promise<ExperienceSubmissionRecord[]> {
  try {
    const q = query(
      collection(db, 'experiences'),
      orderBy('updatedAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((item) =>
      mapExperience(item.id, item.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'experiences');
  }
}

export async function fetchAdminOrganisations(
  maxItems = 100
): Promise<OrganisationRecord[]> {
  try {
    const q = query(
      collection(db, 'organisations'),
      orderBy('updatedAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((item) =>
      mapOrganisation(item.id, item.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'organisations');
  }
}

export async function fetchAdminReports(
  maxItems = 100
): Promise<ContentReportRecord[]> {
  try {
    const q = query(
      collection(db, 'reports'),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((item) =>
      mapReport(item.id, item.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function fetchAdminOrganisers(
  maxItems = 100
): Promise<OrganiserMarkerRecord[]> {
  try {
    const q = query(
      collection(db, 'organisers'),
      orderBy('grantedAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((item) =>
      mapOrganiserMarker(item.id, item.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'organisers');
  }
}

export async function fetchAdminAuditLogs(
  maxItems = 60
): Promise<AdminAuditLogRecord[]> {
  try {
    const q = query(
      collection(db, 'adminAuditLogs'),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((item) =>
      mapAuditLog(item.id, item.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminAuditLogs');
  }
}

export async function fetchOpportunitySummaryForAdmin(
  opportunityId: string
): Promise<Pick<
  OpportunityRecord,
  'id' | 'title' | 'publicationStatus' | 'organiserName'
> | null> {
  if (!isValidFirestoreDocId(opportunityId)) return null;
  try {
    const snap = await getDoc(doc(db, 'opportunities', opportunityId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: snap.id,
      title: String(data.title ?? ''),
      publicationStatus:
        (data.publicationStatus as PublicationStatus) ?? 'published',
      organiserName: String(data.organiserName ?? ''),
    };
  } catch {
    return null;
  }
}

export async function moderateExperienceSubmission(options: {
  adminUid: string;
  experienceId: string;
  title: string;
  decision: 'approved' | 'rejected' | 'changes_requested';
  reviewNote: string;
}): Promise<void> {
  if (
    !isValidFirestoreDocId(options.adminUid) ||
    !isValidFirestoreDocId(options.experienceId)
  ) {
    throw new Error('Invalid administrator or experience identifier.');
  }

  const validationError = validateAdminExperienceDecision({
    decision: options.decision,
    reviewNote: options.reviewNote,
  });
  if (validationError) {
    throw new Error(validationError);
  }

  const cleanNote = normalizeMultilineText(options.reviewNote);
  const expRef = doc(db, 'experiences', options.experienceId);
  const path = `experiences/${options.experienceId}`;

  try {
    const batch = writeBatch(db);
    batch.update(expRef, {
      reviewStatus: options.decision,
      reviewedBy: options.adminUid,
      reviewedAt: serverTimestamp(),
      reviewNote: cleanNote.length > 0 ? cleanNote : null,
      updatedAt: serverTimestamp(),
    });
    addAuditEntryToBatch(batch, {
      actorUid: options.adminUid,
      action: 'experience_moderated',
      targetCollection: 'experiences',
      targetId: options.experienceId,
      summary: `Set experience "${normalizeText(options.title)}" to ${options.decision}`,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setOrganisationVerificationStatus(options: {
  adminUid: string;
  orgId: string;
  orgName: string;
  verificationStatus: 'verified' | 'unverified';
}): Promise<number> {
  if (
    !isValidFirestoreDocId(options.adminUid) ||
    !isValidFirestoreDocId(options.orgId)
  ) {
    throw new Error('Invalid administrator or organisation identifier.');
  }

  const orgRef = doc(db, 'organisations', options.orgId);
  const path = `organisations/${options.orgId}`;

  try {
    const oppSnap = await getDocs(
      query(
        collection(db, 'opportunities'),
        where('organiserId', '==', options.orgId)
      )
    );
    const matchingOpps = oppSnap.docs.filter(
      (item) => item.get('verificationStatus') !== options.verificationStatus
    );

    const batch = writeBatch(db);
    batch.update(
      orgRef,
      options.verificationStatus === 'verified'
        ? {
            verificationStatus: 'verified',
            verifiedBy: options.adminUid,
            verifiedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }
        : {
            verificationStatus: 'unverified',
            verifiedBy: null,
            verifiedAt: null,
            updatedAt: serverTimestamp(),
          }
    );

    for (const oppDoc of matchingOpps.slice(0, 450)) {
      batch.update(oppDoc.ref, {
        verificationStatus: options.verificationStatus,
        updatedAt: serverTimestamp(),
      });
    }

    addAuditEntryToBatch(batch, {
      actorUid: options.adminUid,
      action:
        options.verificationStatus === 'verified'
          ? 'organisation_verified'
          : 'organisation_unverified',
      targetCollection: 'organisations',
      targetId: options.orgId,
      summary: `${
        options.verificationStatus === 'verified' ? 'Verified' : 'Unverified'
      } organisation "${normalizeText(options.orgName)}" (${matchingOpps.length} listings synced)`,
    });

    await batch.commit();
    return matchingOpps.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function grantOrSuspendOrganiser(options: {
  adminUid: string;
  targetUid: string;
  status: 'active' | 'suspended';
}): Promise<void> {
  const cleanTargetUid = options.targetUid.trim();
  const validationError = validateOrganiserRoleGrantInput({
    uid: cleanTargetUid,
    status: options.status,
  });
  if (validationError) {
    throw new Error(validationError);
  }
  if (!isValidFirestoreDocId(options.adminUid)) {
    throw new Error('Invalid administrator identifier.');
  }

  const orgMarkerRef = doc(db, 'organisers', cleanTargetUid);
  const path = `organisers/${cleanTargetUid}`;

  try {
    const existingSnap = await getDoc(orgMarkerRef);
    const batch = writeBatch(db);

    if (existingSnap.exists()) {
      batch.update(orgMarkerRef, {
        status: options.status,
        grantedBy: options.adminUid,
        grantedAt: serverTimestamp(),
      });
    } else {
      batch.set(orgMarkerRef, {
        uid: cleanTargetUid,
        status: options.status,
        grantedBy: options.adminUid,
        grantedAt: serverTimestamp(),
      });
    }

    addAuditEntryToBatch(batch, {
      actorUid: options.adminUid,
      action:
        options.status === 'active'
          ? 'organiser_granted'
          : 'organiser_suspended',
      targetCollection: 'organisers',
      targetId: cleanTargetUid,
      summary: `${
        options.status === 'active' ? 'Granted active' : 'Suspended'
      } organiser access for UID ${cleanTargetUid}`,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function moderateOpportunityListing(options: {
  adminUid: string;
  opportunityId: string;
  title: string;
  publicationStatus: PublicationStatus;
}): Promise<void> {
  if (
    !isValidFirestoreDocId(options.adminUid) ||
    !isValidFirestoreDocId(options.opportunityId)
  ) {
    throw new Error('Invalid administrator or opportunity identifier.');
  }

  const oppRef = doc(db, 'opportunities', options.opportunityId);
  const path = `opportunities/${options.opportunityId}`;

  try {
    const batch = writeBatch(db);
    batch.update(oppRef, {
      publicationStatus: options.publicationStatus,
      updatedAt: serverTimestamp(),
    });
    addAuditEntryToBatch(batch, {
      actorUid: options.adminUid,
      action: 'opportunity_moderated',
      targetCollection: 'opportunities',
      targetId: options.opportunityId,
      summary: `Set opportunity "${normalizeText(options.title)}" publication status to ${options.publicationStatus}`,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReportStatus(options: {
  adminUid: string;
  reportId: string;
  status: ReportStatus;
  resolutionNote: string;
}): Promise<void> {
  if (
    !isValidFirestoreDocId(options.adminUid) ||
    !isValidFirestoreDocId(options.reportId)
  ) {
    throw new Error('Invalid administrator or report identifier.');
  }

  const validationError = validateReportResolutionInput({
    status: options.status,
    resolutionNote: options.resolutionNote,
  });
  if (validationError) {
    throw new Error(validationError);
  }

  const cleanNote = normalizeMultilineText(options.resolutionNote);
  const reportRef = doc(db, 'reports', options.reportId);
  const path = `reports/${options.reportId}`;

  try {
    const batch = writeBatch(db);
    batch.update(reportRef, {
      status: options.status,
      reviewedBy: options.adminUid,
      resolutionNote: cleanNote.length > 0 ? cleanNote : null,
      updatedAt: serverTimestamp(),
    });
    addAuditEntryToBatch(batch, {
      actorUid: options.adminUid,
      action: 'report_updated',
      targetCollection: 'reports',
      targetId: options.reportId,
      summary: `Marked report ${options.reportId} as ${options.status}`,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContentReport(options: {
  adminUid: string;
  reportId: string;
}): Promise<void> {
  if (
    !isValidFirestoreDocId(options.adminUid) ||
    !isValidFirestoreDocId(options.reportId)
  ) {
    throw new Error('Invalid administrator or report identifier.');
  }

  const reportRef = doc(db, 'reports', options.reportId);
  const path = `reports/${options.reportId}`;

  try {
    const batch = writeBatch(db);
    batch.delete(reportRef);
    addAuditEntryToBatch(batch, {
      actorUid: options.adminUid,
      action: 'report_deleted',
      targetCollection: 'reports',
      targetId: options.reportId,
      summary: `Deleted report ${options.reportId}`,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
