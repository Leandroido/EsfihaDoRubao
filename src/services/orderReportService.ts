import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import type { Order } from '@/src/types/order';
import { mapFirestoreDocToOrder } from '@/src/utils/orderMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'orders';
const MAX_REPORT_ORDERS = 1000;

export interface OrdersRangeResult {
  orders: Order[];
  truncated: boolean;
}

/** Busca pedidos compartilhados em um intervalo de datas ISO (YYYY-MM-DD) para geração de relatórios. */
export async function fetchOrdersByDateRange(startDate: string, endDate: string): Promise<OrdersRangeResult> {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('operationDate', '>=', startDate),
    where('operationDate', '<=', endDate),
    orderBy('operationDate', 'desc'),
    limit(MAX_REPORT_ORDERS),
  );
  try {
    const snapshot = await getDocs(q);
    const orders = snapshot.docs.map((snap) =>
      mapFirestoreDocToOrder(snap.id, snap.data(), startDate, timestampToIso),
    );
    return { orders, truncated: snapshot.docs.length >= MAX_REPORT_ORDERS };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

/** Busca vendas com pagamento "a prazo" (ordenadas da mais recente para a mais antiga). */
export async function fetchCreditOrders(): Promise<OrdersRangeResult> {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('paymentMethod', '==', 'a_prazo'),
    limit(MAX_REPORT_ORDERS),
  );
  try {
    const snapshot = await getDocs(q);
    const orders = snapshot.docs
      .map((snap) => {
        const data = snap.data();
        const opDate = String(data.operationDate ?? '');
        return mapFirestoreDocToOrder(snap.id, data, opDate, timestampToIso);
      })
      .filter((order) => order.status !== 'cancelado')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { orders, truncated: snapshot.docs.length >= MAX_REPORT_ORDERS };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}
