import {
  collection, getDocs, limit, orderBy, query, where, type Unsubscribe,
} from 'firebase/firestore';
import type { DailyStaffEntry } from '@/src/types/staff';
import { mapFirestoreDocToDailyStaff } from '@/src/utils/staffMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { subscribeChunkedQuery } from './firestoreLivePagination';
import { fetchAllPaginated } from './firestorePagination';

const COLLECTION_NAME = 'dailyStaff';
const PRIOR_PROBE_LIMIT = 100;

/** Busca os registros de equipe do dia mais recente anterior à data informada (paginado). */
export async function fetchLatestDailyStaffBefore(
  beforeDateIso: string,
): Promise<{ dateIso: string; entries: DailyStaffEntry[] } | null> {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('operationDate', '<', beforeDateIso),
      orderBy('operationDate', 'desc'),
      limit(PRIOR_PROBE_LIMIT),
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty || snapshot.docs.length === 0) return null;
    const all = snapshot.docs.map((snap) => mapFirestoreDocToDailyStaff(snap.id, snap.data(), timestampToIso));
    const latestDate = all[0].operationDate;
    if (snapshot.docs.length >= PRIOR_PROBE_LIMIT && all[all.length - 1].operationDate === latestDate) {
      const entries = await fetchAllPaginated(
        query(collection(db, COLLECTION_NAME), where('operationDate', '==', latestDate)),
        (snap) => mapFirestoreDocToDailyStaff(snap.id, snap.data(), timestampToIso),
        PRIOR_PROBE_LIMIT,
      );
      return { dateIso: latestDate, entries };
    }
    return { dateIso: latestDate, entries: all.filter((entry) => entry.operationDate === latestDate) };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

function subscribeDailyStaffRoleByDate(
  operationDate: string,
  staffRole: 'motoboy' | 'esfiheiro',
  onData: (items: DailyStaffEntry[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const baseQuery = query(
    collection(db, COLLECTION_NAME),
    where('operationDate', '==', operationDate),
    where('staffRole', '==', staffRole),
  );
  return subscribeChunkedQuery(
    COLLECTION_NAME,
    baseQuery,
    (snap) => mapFirestoreDocToDailyStaff(snap.id, snap.data(), timestampToIso),
    (items) => onData([...items].sort((a, b) => a.staffName.localeCompare(b.staffName, 'pt-BR') || a.id.localeCompare(b.id))),
    onError,
  );
}

/** Assina apenas os motoboys escalados no dia (permitido a qualquer usuário autorizado). */
export function subscribeDailyMotoboysByDate(
  operationDate: string,
  onData: (items: DailyStaffEntry[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return subscribeDailyStaffRoleByDate(operationDate, 'motoboy', onData, onError);
}

/** Assina apenas os esfiheiros escalados no dia para cálculo automático da bancada (permitido a qualquer usuário autorizado). */
export function subscribeDailyEsfiheirosByDate(
  operationDate: string,
  onData: (items: DailyStaffEntry[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return subscribeDailyStaffRoleByDate(operationDate, 'esfiheiro', onData, onError);
}
