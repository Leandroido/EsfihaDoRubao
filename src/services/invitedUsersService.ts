import {
  collection, deleteDoc, doc, getDoc, limit, onSnapshot, query, serverTimestamp, setDoc, updateDoc, writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { normalizeEmail, type InvitedUser, type InvitedUserInput, type UserRole } from '@/src/types/auth';
import { sanitizeText } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'invitedUsers';

/** Resultado da verificação de permissão da conta Google autenticada. */
export interface AccessCheckResult { authorized: boolean; isAdmin: boolean; role: UserRole | null; }

/** Dados mínimos da sessão Google usados no registro inicial do proprietário no banco. */
export interface AccessUserContext { uid: string; displayName?: string | null; emailVerified?: boolean; }

async function registerPrimaryOwnerIfConfigured(normalizedEmail: string, ctx?: AccessUserContext): Promise<AccessCheckResult> {
  const configured = (import.meta.env.VITE_DEFAULT_ADMIN_EMAIL as string | undefined) ?? '';
  const defaultAdmin = configured ? normalizeEmail(configured) : '';
  if (!defaultAdmin || normalizedEmail !== defaultAdmin || !ctx?.uid || !ctx.emailVerified) {
    return { authorized: false, isAdmin: false, role: null };
  }
  const batch = writeBatch(db);
  const rawName = sanitizeText(ctx.displayName?.trim() || normalizedEmail.split('@')[0] || 'Administrador', 80);
  batch.set(doc(db, COLLECTION_NAME, normalizedEmail), {
    email: normalizedEmail, name: rawName.length >= 2 ? rawName : 'Administrador',
    role: 'admin', active: true, isPrimaryOwner: true,
    invitedBy: ctx.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'settings', 'primaryOwner'), {
    ownerUid: ctx.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return { authorized: true, isAdmin: true, role: 'admin' };
}

/** Verifica se o e-mail Google está ativo em invitedUsers (ou registra o proprietário inicial no Firestore). */
export async function checkUserAccess(email: string | null | undefined, ctx?: AccessUserContext): Promise<AccessCheckResult> {
  if (!email) return { authorized: false, isAdmin: false, role: null };
  const normalized = normalizeEmail(email);
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAME, normalized));
    if (!snap.exists()) return await registerPrimaryOwnerIfConfigured(normalized, ctx);
    const data = snap.data();
    if (!data.active) return { authorized: false, isAdmin: false, role: null };
    const role: UserRole = data.role === 'admin' ? 'admin' : 'atendente';
    return { authorized: true, isAdmin: role === 'admin', role };
  } catch {
    return { authorized: false, isAdmin: false, role: null };
  }
}

/** Assina a lista completa de convidados (acesso exclusivo para administradores). */
export function subscribeInvitedUsers(onData: (users: InvitedUser[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(query(collection(db, COLLECTION_NAME), limit(100)), (snapshot) => {
    const items: InvitedUser[] = snapshot.docs.map((snap) => {
      const d = snap.data();
      return {
        id: snap.id, email: String(d.email ?? snap.id), name: String(d.name ?? ''),
        role: d.role === 'admin' ? 'admin' : 'atendente', active: Boolean(d.active),
        isPrimaryOwner: Boolean(d.isPrimaryOwner),
        invitedBy: String(d.invitedBy ?? ''), createdAt: timestampToIso(d.createdAt), updatedAt: timestampToIso(d.updatedAt),
      };
    });
    items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    onData(items);
  }, (error) => {
    try { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
    catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
  });
}

/** Convida uma nova conta Google usando o e-mail em minúsculas como ID do documento. */
export async function inviteUser(invitedByUid: string, input: InvitedUserInput): Promise<void> {
  const email = normalizeEmail(input.email);
  try {
    await setDoc(doc(db, COLLECTION_NAME, email), {
      email, name: sanitizeText(input.name, 80), role: input.role,
      active: input.active, invitedBy: invitedByUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  } catch (error) { handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_NAME}/${email}`); }
}

/** Ativa ou revoga o acesso de um usuário convidado. */
export async function toggleInvitedUserActive(email: string, active: boolean): Promise<void> {
  const normalized = normalizeEmail(email);
  try { await updateDoc(doc(db, COLLECTION_NAME, normalized), { active, updatedAt: serverTimestamp() }); }
  catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${normalized}`); }
}

/** Remove um convite do Firestore (o proprietário principal é protegido pelas regras). */
export async function removeInvitedUser(email: string): Promise<void> {
  const normalized = normalizeEmail(email);
  try { await deleteDoc(doc(db, COLLECTION_NAME, normalized)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${normalized}`); }
}
