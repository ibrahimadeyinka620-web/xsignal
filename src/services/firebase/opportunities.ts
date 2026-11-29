import {
  collection,
  deleteDoc,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  orderBy,
  QueryConstraint,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { FieldCategoryId } from '../../types/navigation';
import {
  OpportunityFormInput,
  OpportunityRecord,
  OpportunityRecordStatus,
  OrganisationRecord,
  PublicationStatus,
} from '../../types/opportunity';
import { db } from './app';
import { handleFirestoreError, OperationType } from './firestore';
import {
  normalizeMultilineText,
  normalizeOptionalText,
  normalizeText,
  parseWatDatetimeInputValue,
  validateOpportunityInput,
} from './opportunityValidation';

export const PUBLIC_OPPORTUNITIES_PAGE_SIZE = 50;
const VALID_DOC_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export interface PublishedOpportunitiesPage {
  items: OpportunityRecord[];
  hasMore: boolean;
  lastVisible: DocumentSnapshot | null;
}

export type OpportunityDetailResult =
  | { kind: 'found'; opportunity: OpportunityRecord }
  | { kind: 'not-found' }
  | { kind: 'unavailable' };

export function formatFirestoreQueryErrorMessage(
  error: unknown,
  fallbackMessage: string
): string {
  const rawMessage = error instanceof Error ? error.message : String(error);
  let detailMessage = rawMessage;
  let isStructuredFirestoreError = false;

  try {
    const parsed = JSON.parse(rawMessage) as { error?: string };
    if (typeof parsed.error === 'string' && parsed.error.trim().length > 0) {
      detailMessage = parsed.error;
      isStructuredFirestoreError = true;
    }
  } catch {
    // rawMessage is already plain text
  }

  const lower = detailMessage.toLowerCase();
  if (lower.includes('requires an index') || lower.includes('failed-precondition')) {
    return 'This Firestore query requires a composite index from firestore.indexes.json that is not yet active on the database.';
  }
  if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
    return 'Access to these records was denied by Firestore security rules.';
  }
  if (lower.includes('offline') || lower.includes('unavailable')) {
    return 'Unable to reach Cloud Firestore right now. Check your connection and try again.';
  }
  if (lower.includes('quota exceeded')) {
    return 'Firestore daily free-tier quota was exceeded. Please try again later.';
  }
  if (
    !isStructuredFirestoreError &&
    rawMessage.trim().length > 0 &&
    !rawMessage.toLowerCase().includes('firebaseerror')
  ) {
    return rawMessage.trim();
  }
  return fallbackMessage;
}

export async function fetchPublishedOpportunities(options: {
  category?: FieldCategoryId;
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}): Promise<PublishedOpportunitiesPage> {
  const pageSize = options.pageSize ?? PUBLIC_OPPORTUNITIES_PAGE_SIZE;
  const constraints: QueryConstraint[] = [
    where('publicationStatus', '==', 'published'),
  ];

  if (options.category && options.category !== 'all') {
    constraints.push(where('category', '==', options.category));
  }

  constraints.push(orderBy('updatedAt', 'desc'));

  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }

  constraints.push(limit(pageSize + 1));

  try {
    const snapshot = await getDocs(query(collection(db, 'opportunities'), ...constraints));
    const hasMore = snapshot.docs.length > pageSize;
    const docsToReturn = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;

    const items = docsToReturn.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<OpportunityRecord, 'id'>),
    }));

    return {
      items,
      hasMore,
      lastVisible: docsToReturn.length > 0 ? docsToReturn[docsToReturn.length - 1] : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'opportunities');
  }
}

export async function fetchOpportunityById(
  opportunityId: string
): Promise<OpportunityDetailResult> {
  if (!VALID_DOC_ID_PATTERN.test(opportunityId)) {
    return { kind: 'not-found' };
  }

  try {
    const snap = await getDoc(doc(db, 'opportunities', opportunityId));
    if (!snap.exists()) {
      return { kind: 'not-found' };
    }
    return {
      kind: 'found',
      opportunity: {
        id: snap.id,
        ...(snap.data() as Omit<OpportunityRecord, 'id'>),
      },
    };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      code === 'permission-denied' ||
      message.includes('permission-denied') ||
      message.includes('insufficient permissions')
    ) {
      return { kind: 'unavailable' };
    }
    handleFirestoreError(error, OperationType.GET, `opportunities/${opportunityId}`);
  }
}

export async function fetchOrganiserOpportunities(
  organiserOwnerUid: string
): Promise<OpportunityRecord[]> {
  try {
    const q = query(
      collection(db, 'opportunities'),
      where('organiserOwnerUid', '==', organiserOwnerUid),
      orderBy('updatedAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<OpportunityRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'opportunities');
  }
}

function buildMutableOpportunityFields(input: OpportunityFormInput) {
  const deadlineDate = parseWatDatetimeInputValue(input.deadline);
  const eventDateVal = parseWatDatetimeInputValue(input.eventDate);

  return {
    title: normalizeText(input.title),
    description: normalizeMultilineText(input.description),
    category: input.category,
    type: normalizeText(input.type),
    format: input.format,
    eligibility: normalizeText(input.eligibility),
    location: normalizeText(input.location),
    deadline: deadlineDate ? Timestamp.fromDate(deadlineDate) : null,
    eventDate: eventDateVal ? Timestamp.fromDate(eventDateVal) : null,
    cost: normalizeOptionalText(input.cost),
    registrationUrl: input.registrationUrl.trim(),
    status: input.status,
    publicationStatus: input.publicationStatus,
    updatedAt: serverTimestamp(),
  };
}

export async function createOrganiserOpportunity(
  uid: string,
  organisation: OrganisationRecord,
  input: OpportunityFormInput
): Promise<OpportunityRecord> {
  if (organisation.ownerUid !== uid) {
    throw new Error('You can only publish opportunities for an organisation you own.');
  }

  const errors = validateOpportunityInput({
    ...input,
    organiserId: organisation.id,
  });
  const firstError = Object.values(errors).find((msg) => Boolean(msg));
  if (firstError) {
    throw new Error(firstError);
  }

  const newDocRef = doc(collection(db, 'opportunities'));

  try {
    await setDoc(newDocRef, {
      ...buildMutableOpportunityFields(input),
      organiserId: organisation.id,
      organiserOwnerUid: uid,
      organiserName: organisation.name,
      verificationStatus: organisation.verificationStatus,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `opportunities/${newDocRef.id}`);
  }

  try {
    const createdSnap = await getDoc(newDocRef);
    if (!createdSnap.exists()) {
      throw new Error('Opportunity was saved but could not be reloaded.');
    }
    return {
      id: createdSnap.id,
      ...(createdSnap.data() as Omit<OpportunityRecord, 'id'>),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('could not be reloaded')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `opportunities/${newDocRef.id}`);
  }
}

export async function updateOrganiserOpportunity(
  opportunityId: string,
  input: OpportunityFormInput
): Promise<void> {
  const errors = validateOpportunityInput(input);
  const firstError = Object.values(errors).find((msg) => Boolean(msg));
  if (firstError) {
    throw new Error(firstError);
  }

  try {
    await updateDoc(
      doc(db, 'opportunities', opportunityId),
      buildMutableOpportunityFields(input)
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `opportunities/${opportunityId}`
    );
  }
}

export async function updateOpportunityLifecycleStatus(
  opportunityId: string,
  updates: {
    publicationStatus: PublicationStatus;
    status?: OpportunityRecordStatus;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {
    publicationStatus: updates.publicationStatus,
    updatedAt: serverTimestamp(),
  };
  if (updates.status) {
    payload.status = updates.status;
  }

  try {
    await updateDoc(doc(db, 'opportunities', opportunityId), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `opportunities/${opportunityId}`
    );
  }
}

export async function deleteOrganiserOpportunity(
  opportunityId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'opportunities', opportunityId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `opportunities/${opportunityId}`
    );
  }
}
