import {
  addDoc, collection, deleteDoc, doc, getDocs, limit, onSnapshot, query, serverTimestamp, updateDoc, where, type Unsubscribe,
} from 'firebase/firestore';
import type { DailyExpense, DailyExpenseInput } from '@/src/types/expense';
import { buildDailyExpensePayload, mapFirestoreDocToDailyExpense } from '@/src/utils/expenseMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'dailyExpenses';

function sortEntries(items: DailyExpense[]): DailyExpense[] {
  return items.sort((a, b) => a.expenseName.localeCompare(b.expenseName, 'pt-BR') || a.id.localeCompare(b.id));
}

/** Assina em tempo real os gastos lançados para uma data específica (exclusivo admin). */
export function subscribeDailyExpensesByDate(
  operationDate: string,
  onData: (items: DailyExpense[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const q = query(collection(db, COLLECTION_NAME), where('operationDate', '==', operationDate), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) => mapFirestoreDocToDailyExpense(snap.id, snap.data(), timestampToIso));
      onData(sortEntries(items));
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
      catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
    },
  );
}

/** Busca os gastos lançados em um intervalo de datas para o relatório gerencial (exclusivo admin). */
export async function fetchDailyExpensesByRange(startDate: string, endDate: string): Promise<DailyExpense[]> {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('operationDate', '>=', startDate),
      where('operationDate', '<=', endDate),
      limit(1000),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) => mapFirestoreDocToDailyExpense(snap.id, snap.data(), timestampToIso));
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
      amountCents: Math.max(1, Math.trunc(patch.amountCents)),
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
