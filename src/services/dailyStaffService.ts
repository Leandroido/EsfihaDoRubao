import {
  collection, deleteDoc, doc, orderBy, query, serverTimestamp, setDoc, updateDoc, where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { DailyStaffEntry, DailyStaffInput } from '@/src/types/staff';
import { buildDailyStaffPayload, mapFirestoreDocToDailyStaff } from '@/src/utils/staffMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { subscribeChunkedQuery } from './firestoreLivePagination';
import { fetchAllPaginated } from './firestorePagination';

const COLLECTION_NAME = 'dailyStaff';
const RANGE_PAGE_SIZE = 500;

function sortEntries(items: DailyStaffEntry[]): DailyStaffEntry[] {
  return items.sort((a, b) => a.staffName.localeCompare(b.staffName, 'pt-BR') || a.id.localeCompare(b.id));
}

/**
 * Assina em tempo real os registros de equipe escalados para uma data específica.
 * Blindagem: quando isAdmin é false, restringe obrigatoriamente a query a staffRole == 'motoboy'.
 */
export function subscribeDailyStaffByDate(
  operationDate: string, onData: (items: DailyStaffEntry[]) => void, onError: (error: Error) => void, isAdmin = true,
): Unsubscribe {
  const baseQuery = isAdmin
    ? query(collection(db, COLLECTION_NAME), where('operationDate', '==', operationDate))
    : query(collection(db, COLLECTION_NAME), where('operationDate', '==', operationDate), where('staffRole', '==', 'motoboy'));
  return subscribeChunkedQuery(
    COLLECTION_NAME, baseQuery, (snap) => mapFirestoreDocToDailyStaff(snap.id, snap.data(), timestampToIso),
    (items) => onData(sortEntries(items)), onError,
  );
}

/** Busca todos os lançamentos da equipe em um intervalo de datas via paginação em lotes (exclusivo admin). */
export async function fetchDailyStaffByRange(startDate: string, endDate: string): Promise<DailyStaffEntry[]> {
  try {
    const baseQuery = query(
      collection(db, COLLECTION_NAME), where('operationDate', '>=', startDate),
      where('operationDate', '<=', endDate), orderBy('operationDate', 'desc'),
    );
    return await fetchAllPaginated(baseQuery, (snap) => mapFirestoreDocToDailyStaff(snap.id, snap.data(), timestampToIso), RANGE_PAGE_SIZE);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

/** Gera o ID composto determinístico para impedir diária duplicada no mesmo turno. */
export function buildDailyStaffDocId(operationDate: string, staffMemberId: string): string {
  return `${operationDate.trim()}_${staffMemberId.trim()}`;
}

/** Registra um membro da equipe escalado para o dia informado com ID determinístico. */
export async function createDailyStaff(ownerId: string, input: DailyStaffInput): Promise<string> {
  const payload = buildDailyStaffPayload(input);
  const entryId = buildDailyStaffDocId(payload.operationDate, payload.staffMemberId);
  try {
    await setDoc(doc(db, COLLECTION_NAME, entryId), {
      ...payload,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return entryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_NAME}/${entryId}`);
  }
}

/** Atualiza nome snapshot, cargo, diária, observação ou status ativo de um lançamento da equipe do dia. */
export async function updateDailyStaff(
  id: string,
  patch: Partial<Pick<DailyStaffInput, 'staffName' | 'staffRole' | 'dailyRateCents' | 'notes' | 'active'>>,
): Promise<void> {
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.staffName !== undefined) payload.staffName = patch.staffName.trim().slice(0, 80);
    if (patch.staffRole !== undefined) payload.staffRole = patch.staffRole;
    if (patch.dailyRateCents !== undefined) payload.dailyRateCents = Math.max(0, Math.trunc(patch.dailyRateCents));
    if (patch.notes !== undefined) payload.notes = patch.notes.trim().slice(0, 200);
    if (typeof patch.active === 'boolean') payload.active = patch.active;
    await updateDoc(doc(db, COLLECTION_NAME, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
}

/** Exclui um lançamento de equipe do dia (exclusivo admin). */
export async function deleteDailyStaff(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
  }
}
