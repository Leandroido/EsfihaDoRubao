import { collection, doc, getDocs, query, where, writeBatch, type DocumentReference } from 'firebase/firestore';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { invalidateRecentOrdersCache } from './orderQueryService';

const ORDERS_COLLECTION = 'orders';
const DAILY_STAFF_COLLECTION = 'dailyStaff';
const COUNTERS_COLLECTION = 'dailyOrderCounters';
const MAX_BATCH_OPS = 450;

/** Resultado da limpeza do dia operacional com totais excluídos. */
export interface ResetOperationalDayResult {
  operationDate: string;
  deletedOrdersCount: number;
  deletedStaffCount: number;
}

/**
 * Exclui em lote todos os pedidos, escalas diárias da equipe e o contador sequencial de uma data operacional (uso exclusivo admin).
 * Reinicia a numeração diária para que o próximo pedido criado nessa data volte ao número #1.
 */
export async function resetOperationalDay(operationDate: string): Promise<ResetOperationalDayResult> {
  const cleanDate = operationDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new Error('Data operacional inválida para zerar o dia.');
  }

  try {
    const [ordersSnap, staffSnap] = await Promise.all([
      getDocs(query(collection(db, ORDERS_COLLECTION), where('operationDate', '==', cleanDate))),
      getDocs(query(collection(db, DAILY_STAFF_COLLECTION), where('operationDate', '==', cleanDate))),
    ]);

    const refs: DocumentReference[] = [
      ...ordersSnap.docs.map((item) => item.ref),
      ...staffSnap.docs.map((item) => item.ref),
      doc(db, COUNTERS_COLLECTION, cleanDate),
    ];

    for (let i = 0; i < refs.length; i += MAX_BATCH_OPS) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + MAX_BATCH_OPS)) batch.delete(ref);
      await batch.commit();
    }

    invalidateRecentOrdersCache();
    return {
      operationDate: cleanDate,
      deletedOrdersCount: ordersSnap.size,
      deletedStaffCount: staffSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COUNTERS_COLLECTION}/${cleanDate}`);
  }
}
