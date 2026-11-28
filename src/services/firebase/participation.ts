import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  QueryConstraint,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { FieldCategoryId } from '../../types/navigation';
import { OpportunityRecord } from '../../types/opportunity';
import {
  ExperienceSubmissionInput,
  ExperienceSubmissionRecord,
  InterestedOpportunityRecord,
  ParticipationFormInput,
  ParticipationRecord,
  ReflectionFormInput,
  SavedOpportunityRecord,
  StudentReflectionRecord,
} from '../../types/participation';
import { db } from './app';
import { handleFirestoreError, OperationType } from './firestore';
import {
  normalizeMultilineText,
  normalizeText,
} from './opportunityValidation';
import {
  isValidFirestoreDocId,
  normalizeParticipationNotes,
  normalizeRelatedRecordId,
  validateExperienceSubmissionInput,
  validateParticipationInput,
  validateReflectionInput,
} from './participationValidation';

export const COMMUNITY_EXPERIENCES_LIMIT = 50;

export async function fetchSavedOpportunities(
  uid: string
): Promise<SavedOpportunityRecord[]> {
  if (!isValidFirestoreDocId(uid)) {
    return [];
  }
  const path = `users/${uid}/savedOpportunities`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'savedOpportunities'), orderBy('savedAt', 'desc'))
    );
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<SavedOpportunityRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchInterestedOpportunities(
  uid: string
): Promise<InterestedOpportunityRecord[]> {
  if (!isValidFirestoreDocId(uid)) {
    return [];
  }
  const path = `users/${uid}/interestedOpportunities`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'interestedOpportunities'),
        orderBy('markedAt', 'desc')
      )
    );
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<InterestedOpportunityRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOpportunityEngagementForStudent(
  uid: string,
  opportunityId: string
): Promise<{
  isSaved: boolean;
  isInterested: boolean;
  completedCount: number;
}> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(opportunityId)) {
    return { isSaved: false, isInterested: false, completedCount: 0 };
  }

  try {
    const [savedSnap, interestedSnap, recordsSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid, 'savedOpportunities', opportunityId)),
      getDoc(doc(db, 'users', uid, 'interestedOpportunities', opportunityId)),
      getDocs(
        query(
          collection(db, 'users', uid, 'participationRecords'),
          where('targetId', '==', opportunityId)
        )
      ),
    ]);

    return {
      isSaved: savedSnap.exists(),
      isInterested: interestedSnap.exists(),
      completedCount: recordsSnap.docs.filter(
        (docSnap) => docSnap.data()?.targetType === 'opportunity'
      ).length,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `users/${uid}/savedOpportunities/${opportunityId}`
    );
  }
}

export async function saveOpportunity(
  uid: string,
  opportunityId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(opportunityId)) {
    throw new Error('Invalid user or opportunity identifier.');
  }
  const path = `users/${uid}/savedOpportunities/${opportunityId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'savedOpportunities', opportunityId), {
      opportunityId,
      savedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unsaveOpportunity(
  uid: string,
  opportunityId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(opportunityId)) {
    throw new Error('Invalid user or opportunity identifier.');
  }
  const path = `users/${uid}/savedOpportunities/${opportunityId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedOpportunities', opportunityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markOpportunityInterested(
  uid: string,
  opportunityId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(opportunityId)) {
    throw new Error('Invalid user or opportunity identifier.');
  }
  const path = `users/${uid}/interestedOpportunities/${opportunityId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'interestedOpportunities', opportunityId),
      {
        opportunityId,
        markedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unmarkOpportunityInterested(
  uid: string,
  opportunityId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(opportunityId)) {
    throw new Error('Invalid user or opportunity identifier.');
  }
  const path = `users/${uid}/interestedOpportunities/${opportunityId}`;
  try {
    await deleteDoc(
      doc(db, 'users', uid, 'interestedOpportunities', opportunityId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function resolveAccessibleOpportunitiesMap(
  opportunityIds: string[]
): Promise<Record<string, OpportunityRecord | null>> {
  const uniqueIds = Array.from(
    new Set(opportunityIds.filter((id) => isValidFirestoreDocId(id)))
  );
  const result: Record<string, OpportunityRecord | null> = {};

  await Promise.all(
    uniqueIds.map(async (opportunityId) => {
      try {
        const snap = await getDoc(doc(db, 'opportunities', opportunityId));
        result[opportunityId] = snap.exists()
          ? {
              id: snap.id,
              ...(snap.data() as Omit<OpportunityRecord, 'id'>),
            }
          : null;
      } catch {
        // Unpublished or removed listings deny direct student reads under security rules
        result[opportunityId] = null;
      }
    })
  );

  return result;
}

export async function fetchParticipationRecords(
  uid: string
): Promise<ParticipationRecord[]> {
  if (!isValidFirestoreDocId(uid)) {
    return [];
  }
  const path = `users/${uid}/participationRecords`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'participationRecords'),
        orderBy('completedAt', 'desc')
      )
    );
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<ParticipationRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createParticipationRecord(
  uid: string,
  input: ParticipationFormInput
): Promise<string> {
  if (!isValidFirestoreDocId(uid)) {
    throw new Error('Invalid user identifier.');
  }
  const errors = validateParticipationInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const path = `users/${uid}/participationRecords`;
  try {
    const docRef = await addDoc(
      collection(db, 'users', uid, 'participationRecords'),
      {
        targetType: input.targetType,
        targetId: input.targetId.trim(),
        targetTitle: normalizeText(input.targetTitle),
        selfReported: true,
        notes: normalizeParticipationNotes(input.notes),
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
    );
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateParticipationRecord(
  uid: string,
  recordId: string,
  updates: { targetTitle: string; notes: string }
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(recordId)) {
    throw new Error('Invalid participation record identifier.');
  }

  const errors = validateParticipationInput({
    targetType: 'opportunity',
    targetId: 'placeholder-id',
    targetTitle: updates.targetTitle,
    notes: updates.notes,
  });
  if (errors.targetTitle) {
    throw new Error(errors.targetTitle);
  }
  if (errors.notes) {
    throw new Error(errors.notes);
  }

  const path = `users/${uid}/participationRecords/${recordId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'participationRecords', recordId), {
      targetTitle: normalizeText(updates.targetTitle),
      notes: normalizeParticipationNotes(updates.notes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteParticipationRecord(
  uid: string,
  recordId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(recordId)) {
    throw new Error('Invalid participation record identifier.');
  }
  const path = `users/${uid}/participationRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'participationRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStudentReflections(
  uid: string
): Promise<StudentReflectionRecord[]> {
  if (!isValidFirestoreDocId(uid)) {
    return [];
  }
  const path = `users/${uid}/reflections`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'reflections'), orderBy('updatedAt', 'desc'))
    );
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<StudentReflectionRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createStudentReflection(
  uid: string,
  input: ReflectionFormInput
): Promise<string> {
  if (!isValidFirestoreDocId(uid)) {
    throw new Error('Invalid user identifier.');
  }
  const errors = validateReflectionInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const path = `users/${uid}/reflections`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'reflections'), {
      title: normalizeText(input.title),
      content: normalizeMultilineText(input.content),
      relatedRecordId: normalizeRelatedRecordId(input.relatedRecordId),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentReflection(
  uid: string,
  reflectionId: string,
  input: ReflectionFormInput
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(reflectionId)) {
    throw new Error('Invalid reflection identifier.');
  }
  const errors = validateReflectionInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const path = `users/${uid}/reflections/${reflectionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reflections', reflectionId), {
      title: normalizeText(input.title),
      content: normalizeMultilineText(input.content),
      relatedRecordId: normalizeRelatedRecordId(input.relatedRecordId),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentReflection(
  uid: string,
  reflectionId: string
): Promise<void> {
  if (!isValidFirestoreDocId(uid) || !isValidFirestoreDocId(reflectionId)) {
    throw new Error('Invalid reflection identifier.');
  }
  const path = `users/${uid}/reflections/${reflectionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reflections', reflectionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStudentExperiences(
  uid: string
): Promise<ExperienceSubmissionRecord[]> {
  if (!isValidFirestoreDocId(uid)) {
    return [];
  }
  const path = `experiences?authorUid=${uid}`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'experiences'),
        where('authorUid', '==', uid),
        orderBy('updatedAt', 'desc')
      )
    );
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<ExperienceSubmissionRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchApprovedExperiences(
  category: FieldCategoryId = 'all',
  maxResults: number = COMMUNITY_EXPERIENCES_LIMIT
): Promise<ExperienceSubmissionRecord[]> {
  const constraints: QueryConstraint[] = [where('reviewStatus', '==', 'approved')];
  if (category !== 'all') {
    constraints.push(where('category', '==', category));
  }
  constraints.push(orderBy('updatedAt', 'desc'));
  constraints.push(limit(maxResults));

  try {
    const snap = await getDocs(query(collection(db, 'experiences'), ...constraints));
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<ExperienceSubmissionRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'experiences');
  }
}

export async function createExperienceSubmission(
  uid: string,
  input: ExperienceSubmissionInput
): Promise<string> {
  if (!isValidFirestoreDocId(uid)) {
    throw new Error('Invalid user identifier.');
  }
  const errors = validateExperienceSubmissionInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  try {
    const docRef = await addDoc(collection(db, 'experiences'), {
      authorUid: uid,
      title: normalizeText(input.title),
      description: normalizeMultilineText(input.description),
      category: input.category,
      reviewStatus: 'pending',
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'experiences');
  }
}

export async function updateExperienceSubmission(
  experienceId: string,
  input: ExperienceSubmissionInput,
  options?: { resubmitForReview?: boolean }
): Promise<void> {
  if (!isValidFirestoreDocId(experienceId)) {
    throw new Error('Invalid experience submission identifier.');
  }
  const errors = validateExperienceSubmissionInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const payload: Record<string, unknown> = {
    title: normalizeText(input.title),
    description: normalizeMultilineText(input.description),
    category: input.category,
    updatedAt: serverTimestamp(),
  };

  if (options?.resubmitForReview) {
    payload.reviewStatus = 'pending';
  }

  try {
    await updateDoc(doc(db, 'experiences', experienceId), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `experiences/${experienceId}`
    );
  }
}

export async function deleteExperienceSubmission(
  experienceId: string
): Promise<void> {
  if (!isValidFirestoreDocId(experienceId)) {
    throw new Error('Invalid experience submission identifier.');
  }
  try {
    await deleteDoc(doc(db, 'experiences', experienceId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `experiences/${experienceId}`
    );
  }
}
