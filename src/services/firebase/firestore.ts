import { doc, getDocFromServer } from 'firebase/firestore';
import { auth, db } from './app';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };

  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type FirestoreConnectionStatus =
  | 'checking'
  | 'connected'
  | 'offline'
  | 'error';

export interface ConnectivityResult {
  status: Exclude<FirestoreConnectionStatus, 'checking'>;
  errorMessage?: string;
}

function isTransientOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const message = error instanceof Error ? error.message : String(error);
  return (
    code === 'unavailable' ||
    message.includes('the client is offline') ||
    message.includes('unavailable')
  );
}

export async function testConnection(): Promise<ConnectivityResult> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return { status: 'connected' };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (isTransientOfflineError(error)) {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          continue;
        }
        console.error(
          'Please check your Firebase configuration (Firestore unreachable or offline).'
        );
        return { status: 'offline', errorMessage: message };
      }

      console.error('Firestore connectivity check failed:', message);
      return { status: 'error', errorMessage: message };
    }
  }

  return { status: 'offline', errorMessage: 'Firestore unreachable or offline.' };
}
