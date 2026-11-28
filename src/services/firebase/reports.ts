import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ContentReportInput } from '../../types/notification';
import { db } from './app';
import { handleFirestoreError, OperationType } from './firestore';
import {
  buildDeterministicReportId,
  validateReportInput,
} from './notificationAndReportValidation';
import { normalizeMultilineText } from './opportunityValidation';
import { isValidFirestoreDocId } from './participationValidation';

export async function submitContentReport(
  reporterUid: string,
  input: ContentReportInput
): Promise<string> {
  if (!isValidFirestoreDocId(reporterUid)) {
    throw new Error('Sign in with a valid student account before reporting.');
  }

  const errors = validateReportInput(input);
  const firstError = Object.values(errors).find(Boolean);
  if (firstError) {
    throw new Error(firstError);
  }

  const targetId = input.targetId.trim();
  const reportId = buildDeterministicReportId(
    reporterUid,
    input.targetType,
    targetId
  );
  const path = `reports/${reportId}`;

  try {
    await setDoc(doc(db, 'reports', reportId), {
      reporterUid,
      targetType: input.targetType,
      targetId,
      reason: normalizeMultilineText(input.reason),
      status: 'open',
      reviewedBy: null,
      resolutionNote: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reportId;
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    const message = error instanceof Error ? error.message : String(error);
    if (
      code === 'permission-denied' ||
      message.includes('Missing or insufficient permissions')
    ) {
      throw new Error(
        'You have already submitted a report for this item, or your report could not be saved. Administrators review each open report in the moderation queue.'
      );
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
