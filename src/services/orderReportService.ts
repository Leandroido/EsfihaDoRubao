import { collection, orderBy, query, where } from 'firebase/firestore';
import type { Order } from '@/src/types/order';
import { mapFirestoreDocToOrder } from '@/src/utils/orderMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { fetchAllPaginated } from './firestorePagination';

const COLLECTION_NAME = 'orders';
const REPORT_PAGE_SIZE = 500;

export interface OrdersRangeResult {
  orders: Order[];
  truncated: boolean;
}

/** Busca todos os pedidos em um intervalo de datas ISO (YYYY-MM-DD) em lotes paginados para relatórios. */
export async function fetchOrdersByDateRange(startDate: string, endDate: string): Promise<OrdersRangeResult> {
  const baseQuery = query(
    collection(db, COLLECTION_NAME),
    where('operationDate', '>=', startDate),
    where('operationDate', '<=', endDate),
    orderBy('operationDate', 'desc'),
  );
  try {
    const orders = await fetchAllPaginated(
      baseQuery,
      (snap) => mapFirestoreDocToOrder(snap.id, snap.data(), startDate, timestampToIso),
      REPORT_PAGE_SIZE,
    );
    return { orders, truncated: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

/** Busca todas as vendas com pagamento "a prazo" em lotes paginados (mais recentes primeiro). */
export async function fetchCreditOrders(): Promise<OrdersRangeResult> {
  const baseQuery = query(collection(db, COLLECTION_NAME), where('paymentMethod', '==', 'a_prazo'));
  try {
    const rawOrders = await fetchAllPaginated(
      baseQuery,
      (snap) => {
        const data = snap.data();
        return mapFirestoreDocToOrder(snap.id, data, String(data.operationDate ?? ''), timestampToIso);
      },
      REPORT_PAGE_SIZE,
    );
    const orders = rawOrders
      .filter((order) => order.status !== 'cancelado')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { orders, truncated: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}
