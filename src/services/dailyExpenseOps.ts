import {
  collection, getDocs, limit, orderBy, query, where, type Unsubscribe,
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
