import { auth } from './firebaseConfig';
import { recordErrorLog } from './errorLogService';

/** Tipos de operação rastreados pelo manipulador estruturado de erros Firestore. */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/** Contexto estruturado serializado em JSON ao capturar erros do Firestore. */
interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: Array<{ providerId?: string | null; email?: string | null }>;
  };
}

/**
 * Propaga erro estruturado do Firestore com contexto de autenticação e operação.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const user = auth.currentUser;
  const info: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
  };
  recordErrorLog({
    source: 'firestore',
    message: `${operationType}${path ? ` (${path})` : ''}: ${info.error}`,
    details: JSON.stringify(info, null, 2),
  });
  console.error('Firestore Error:', JSON.stringify(info));
  throw new Error(JSON.stringify(info));
}
