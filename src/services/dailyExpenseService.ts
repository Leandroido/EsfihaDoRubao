import {
  addDoc, collection, deleteDoc, doc, orderBy, query, serverTimestamp, updateDoc, where, type Unsubscribe,
} from 'firebase/firestore';
import type { DailyExpense, DailyExpenseInput } from '@/src/types/expense';
import { buildDailyExpensePayload, mapFirestoreDocToDailyExpense } from '@/src/utils/expenseMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { subscribeChunkedQuery } from './firestoreLivePagination';
import { fetchAllPaginated } from './firestorePagination';

const COLLECTION_NAME = 'dailyExpenses';
const RANGE_PAGE_SIZE = 500;

function sortEntries(items: DailyExpense[]): DailyExpense[] {
  return items.sort((a, b) => a.expenseName.localeCompare(b.expenseName, 'pt-BR') || a.id.localeCompare(b.id));
}

/** Assina em tempo real os gastos lançados para uma data específica (exclusivo admin). */
export function subscribeDailyExpensesByDate(
  operationDate: string,
  onData: (items: DailyExpense[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const baseQuery = query(collection(db, COLLECTION_NAME), where('operationDate', '==', operationDate));
  return subscribeChunkedQuery(
    COLLECTION_NAME,
    baseQuery,
    (snap) => mapFirestoreDocToDailyExpense(snap.id, snap.data(), timestampToIso),
    (items) => onData(sortEntries(items)),
    onError,
  );
}

/** Busca todos os gastos lançados em um intervalo de datas via paginação em lotes (exclusivo admin). */
export async function fetchDailyExpensesByRange(startDate: string, endDate: string): Promise<DailyExpense[]> {
  try {
    const baseQuery = query(
      collection(db, COLLECTION_NAME),
      where('operationDate', '>=', startDate),
      where('operationDate', '<=', endDate),
      orderBy('operationDate', 'desc'),
    );
    return await fetchAllPaginated(
      baseQuery,
      (snap) => mapFirestoreDocToDailyExpense(snap.id, snap.data(), timestampToIso),
      RANGE_PAGE_SIZE,
    );
  } catch (error) { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
}

/** Registra um novo gasto para o dia informado. */
export async function createDailyExpense(ownerId: string, input: DailyExpenseInput): Promise<string> {
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      ...buildDailyExpensePayload(input),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) { handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME); }
}

/** Atualiza valor, snapshot ou observação de um gasto já lançado no dia. */
export async function updateDailyExpense(
  id: string,
  patch: Pick<DailyExpenseInput, 'expenseName' | 'expenseRole' | 'amountCents' | 'notes'>,
): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      expenseName: patch.expenseName.trim().slice(0, 80),
      expenseRole: patch.expenseRole,
      amountCents: Math.max(0, Math.trunc(patch.amountCents)),
      notes: patch.notes.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}

/** Exclui um lançamento de gasto do dia (exclusivo admin). */
export async function deleteDailyExpense(id: string): Promise<void> {
  try { await deleteDoc(doc(db, COLLECTION_NAME, id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`); }
}
