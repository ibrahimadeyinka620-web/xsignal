import { getApps, initializeApp, App } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';

export const DEFAULT_FIRESTORE_DATABASE_ID =
  'ai-studio-campussignal-9c91eed6-fc14-4e59-bb27-e4dfdc6b9db7';

export const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || DEFAULT_FIRESTORE_DATABASE_ID;

export const APP_BASE_URL = (
  process.env.APP_BASE_URL || 'https://campus-signal-c0d53.web.app'
).replace(/\/+$/, '');

export const RESEND_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL ||
  'Campus Signal <notifications@campus-signal.example>';

export const FUNCTIONS_REGION = process.env.FUNCTIONS_REGION || 'europe-west1';

/**
 * Bound via Firebase Secret Manager at deploy time:
 * firebase functions:secrets:set RESEND_API_KEY
 */
export const resendApiKeySecret = defineSecret('RESEND_API_KEY');

export function getAdminApp(): App {
  return getApps().length > 0 ? getApps()[0] : initializeApp();
}

export function getNamedFirestore(): Firestore {
  return getFirestore(getAdminApp(), FIRESTORE_DATABASE_ID);
}
