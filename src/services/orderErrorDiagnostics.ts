import type { User } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { normalizeEmail } from '@/src/types/auth';
import { buildOrderErrorContext } from '@/src/utils/orderErrorContext';
import { db } from './firebaseConfig';
import { resolveFirestoreDatabaseId } from './firebaseOptionsResolver';

function errorSummary(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') return err.code;
  return err instanceof Error ? err.message : String(err);
}

/**
 * Coleta diagnóstico técnico sem PII após falha de gravação de pedido (claims JWT, invitedUsers no servidor e alvo Firestore).
 */
export async function collectOrderErrorDiagnostics(
  payload: Record<string, unknown>,
  user: User | null | undefined,
  error: unknown,
  orderId?: string,
): Promise<Record<string, unknown>> {
  const base = buildOrderErrorContext(payload, user?.uid);
  const projectId = (db as { app?: { options?: { projectId?: string } } })?.app?.options?.projectId ?? null;
  const databaseId = resolveFirestoreDatabaseId();
  let tokenClaims: Record<string, unknown> | null = null;
  let invitedUserServer: Record<string, unknown> | null = null;
  let existingOrderServer: Record<string, unknown> | null = null;

  if (user && typeof user.getIdTokenResult === 'function') {
    try {
      const token = await user.getIdTokenResult(false);
      tokenClaims = {
        signInProvider: token.signInProvider ?? null,
        emailVerified: Boolean(token.claims?.email_verified),
        emailMatches: typeof token.claims?.email === 'string' && Boolean(user.email)
          ? normalizeEmail(token.claims.email) === normalizeEmail(user.email!)
          : false,
        emailIsLower: typeof token.claims?.email === 'string' ? token.claims.email === token.claims.email.toLowerCase() : null,
      };
    } catch (err) {
      tokenClaims = { error: errorSummary(err) };
    }
  }

  if (user?.email) {
    try {
      const snap = await getDocFromServer(doc(db, 'invitedUsers', normalizeEmail(user.email)));
      const d = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
      invitedUserServer = snap.exists()
        ? { exists: true, active: d.active ?? null, role: d.role ?? null, hasActiveBool: typeof d.active === 'boolean' }
        : { exists: false };
    } catch (err) {
      invitedUserServer = { error: errorSummary(err) };
    }
  }

  if (orderId) {
    try {
      const snap = await getDocFromServer(doc(db, 'orders', orderId));
      const d = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
      existingOrderServer = snap.exists()
        ? {
            exists: true, status: d.status ?? null, channel: d.channel ?? null,
            ownerMatchesAuth: typeof d.ownerId === 'string' && Boolean(user?.uid) && d.ownerId === user?.uid,
            hasCreatedAt: 'createdAt' in d, hasOrderNumber: 'orderNumber' in d,
            hasOperationDate: 'operationDate' in d, hasOwnerId: 'ownerId' in d,
          }
        : { exists: false };
    } catch (err) {
      existingOrderServer = { error: errorSummary(err) };
    }
  }

  return {
    ...base,
    errorCode: errorSummary(error),
    firebaseTarget: { projectId, databaseId },
    online: typeof navigator === 'undefined' ? null : navigator.onLine,
    tokenClaims,
    invitedUserServer,
    ...(existingOrderServer ? { existingOrderServer } : {}),
  };
}
