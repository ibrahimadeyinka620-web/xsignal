import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OrganisationFormInput,
  OrganisationRecord,
} from '../../types/opportunity';
import { db } from './app';
import { handleFirestoreError, OperationType } from './firestore';
import {
  normalizeMultilineText,
  normalizeText,
  validateOrganisationDescriptionUpdate,
  validateOrganisationInput,
} from './opportunityValidation';

export async function getOwnedOrganisations(
  uid: string
): Promise<OrganisationRecord[]> {
  try {
    const q = query(
      collection(db, 'organisations'),
      where('ownerUid', '==', uid),
      orderBy('updatedAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<OrganisationRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'organisations');
  }
}

export async function createActiveOrganiserOrganisation(
  uid: string,
  input: OrganisationFormInput
): Promise<OrganisationRecord> {
  const validationErrors = validateOrganisationInput(input);
  if (validationErrors.name || validationErrors.description) {
    throw new Error(
      validationErrors.name ||
        validationErrors.description ||
        'Please review your organisation details.'
    );
  }

  // 1. Confirm current user has an active organiser role in backend markers
  let organiserSnap;
  try {
    organiserSnap = await getDoc(doc(db, 'organisers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `organisers/${uid}`);
  }

  if (!organiserSnap.exists() || organiserSnap.data()?.status !== 'active') {
    throw new Error(
      'Only active organisers can create an organisation profile.'
    );
  }

  // 2. Confirm user does not already own an organisation (deterministic slot + query check)
  const existingOwned = await getOwnedOrganisations(uid);
  if (existingOwned.length > 0) {
    throw new Error(
      'You already own an organisation profile. Only one organisation per organiser is supported for the MVP.'
    );
  }

  const orgRef = doc(db, 'organisations', uid);
  let slotSnap;
  try {
    slotSnap = await getDoc(orgRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `organisations/${uid}`);
  }

  if (slotSnap.exists()) {
    throw new Error(
      'An organisation profile already exists for your account.'
    );
  }

  // 3-6. Build strictly validated payload with server timestamps & unverified default
  const cleanName = normalizeText(input.name);
  const cleanDescription = normalizeMultilineText(input.description);

  try {
    await setDoc(orgRef, {
      name: cleanName,
      description: cleanDescription,
      ownerUid: uid,
      verificationStatus: 'unverified',
      verifiedAt: null,
      verifiedBy: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `organisations/${uid}`);
  }

  try {
    const createdSnap = await getDoc(orgRef);
    if (!createdSnap.exists()) {
      throw new Error('Organisation was saved but could not be reloaded.');
    }
    return {
      id: createdSnap.id,
      ...(createdSnap.data() as Omit<OrganisationRecord, 'id'>),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('could not be reloaded')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `organisations/${uid}`);
  }
}

export async function updateOrganisationDescription(
  orgId: string,
  description: string
): Promise<void> {
  const errorMessage = validateOrganisationDescriptionUpdate(description);
  if (errorMessage) {
    throw new Error(errorMessage);
  }

  try {
    await updateDoc(doc(db, 'organisations', orgId), {
      description: normalizeMultilineText(description),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `organisations/${orgId}`);
  }
}
