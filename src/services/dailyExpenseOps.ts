import {
  collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, where, type Unsubscribe,
} from 'firebase/firestore';
import type { DailyExpense } from '@/src/types/expense';
import { mapFirestoreDocToDailyExpense } from '@/src/utils/expenseMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { subscribeChunkedQuery } from './firestoreLivePagination';
import { fetchAllPaginated } from './firestorePagination';

const COLLECTION_NAME = 'dailyExpenses';
const PRIOR_PROBE_LIMIT = 100;

/** Busca os gastos do dia mais recente anterior à data informada (paginado se houver muitos lançamentos). */
export async function fetchLatestDailyExpensesBefore(
  beforeDateIso: string,
): Promise<{ dateIso: string; entries: DailyExpense[] } | null> {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('operationDate', '<', beforeDateIso),
      orderBy('operationDate', 'desc'),
      limit(PRIOR_PROBE_LIMIT),
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty || snapshot.docs.length === 0) return null;
    const all = snapshot.docs.map((snap) => mapFirestoreDocToDailyExpense(snap.id, snap.data(), timestampToIso));
    const latestDate = all[0].operationDate;
    if (snapshot.docs.length >= PRIOR_PROBE_LIMIT && all[all.length - 1].operationDate === latestDate) {
      const entries = await fetchAllPaginated(
        query(collection(db, COLLECTION_NAME), where('operationDate', '==', latestDate)),
        (snap) => mapFirestoreDocToDailyExpense(snap.id, snap.data(), timestampToIso),
        PRIOR_PROBE_LIMIT,
      );
      return { dateIso: latestDate, entries };
    }
    return { dateIso: latestDate, entries: all.filter((entry) => entry.operationDate === latestDate) };
  } catch (error) { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
}

/** Assina apenas os motoboys lançados nos gastos do dia (permitido a qualquer usuário autorizado). */
export function subscribeDailyMotoboysByDate(
  operationDate: string,
  onData: (items: DailyExpense[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const baseQuery = query(
    collection(db, COLLECTION_NAME),
    where('operationDate', '==', operationDate),
    where('expenseRole', '==', 'motoboy'),
  );
  return subscribeChunkedQuery(
    COLLECTION_NAME,
    baseQuery,
    (snap) => mapFirestoreDocToDailyExpense(snap.id, snap.data(), timestampToIso),
    (items) => onData([...items].sort((a, b) => a.expenseName.localeCompare(b.expenseName, 'pt-BR') || a.id.localeCompare(b.id))),
    onError,
  );
}

/** Soma atomicamente a taxa de entrega ao gasto diário de um motoboy existente (qualquer usuário autorizado). */
export async function incrementMotoboyExpenseById(entryId: string, deliveryFeeCents: number): Promise<void> {
  const fee = Math.max(0, Math.trunc(deliveryFeeCents));
  if (fee <= 0) return;
  try {
    const ref = doc(db, COLLECTION_NAME, entryId);
    await runTransaction(db, async (tx) => {
      const fresh = await tx.get(ref);
      if (!fresh.exists()) return;
      const current = Number(fresh.data().amountCents ?? 0);
      tx.update(ref, { amountCents: Math.min(1_000_000, Math.max(0, Math.trunc(current + fee))), updatedAt: serverTimestamp() });
    });
  } catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${entryId}`); }
}

/** Ajusta (soma ou subtrai) o gasto diário de um motoboy na troca/desvinculação (exclusivo admin nas regras). */
export async function adjustMotoboyExpenseById(entryId: string, deltaCents: number): Promise<void> {
  const delta = Math.trunc(deltaCents);
  if (delta === 0) return;
  try {
    const ref = doc(db, COLLECTION_NAME, entryId);
    await runTransaction(db, async (tx) => {
      const fresh = await tx.get(ref);
      if (!fresh.exists()) return;
      const current = Number(fresh.data().amountCents ?? 0);
      tx.update(ref, { amountCents: Math.min(1_000_000, Math.max(0, Math.trunc(current + delta))), updatedAt: serverTimestamp() });
    });
  } catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${entryId}`); }
}

