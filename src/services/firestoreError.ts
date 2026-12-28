import { describeFirestoreErrorCause } from '@/src/utils/errorLogFormat';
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
  errorCode: string | null;
  causeSummary: string;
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
  debugContext?: Record<string, unknown>;
}

function extractErrorCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return null;
}

/**
 * Propaga erro estruturado do Firestore com código, diagnóstico legível, autenticação e metadados sem PII.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  debugContext?: Record<string, unknown>,
): never {
  const user = auth.currentUser;
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errorCode = extractErrorCode(error);
  const causeSummary = describeFirestoreErrorCause(errorCode, rawMessage, debugContext);
  const info: FirestoreErrorInfo = {
    error: rawMessage,
    errorCode,
    causeSummary,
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
    ...(debugContext ? { debugContext } : {}),
  };
  const codeLabel = errorCode ? ` [${errorCode}]` : '';
  recordErrorLog({
    source: 'firestore',
    message: `${operationType}${path ? ` (${path})` : ''}${codeLabel}: ${causeSummary}`,
    details: JSON.stringify(info, null, 2),
  });
  console.error('Firestore Error:', JSON.stringify(info));
  throw new Error(JSON.stringify(info));
}
