import { collection, orderBy, query, where, type QueryDocumentSnapshot, type Unsubscribe } from 'firebase/firestore';
import type { Order } from '@/src/types/order';
import { findLatestCustomerOrderByPhone, normalizePhoneDigits } from '@/src/utils/customerLookup';
import { mapFirestoreDocToOrder } from '@/src/utils/orderMapper';
import { db, timestampToIso } from './firebaseConfig';
import { subscribeChunkedQuery } from './firestoreLivePagination';
import { fetchPaginatedSlice } from './firestorePagination';

const COLLECTION_NAME = 'orders';
const PHONE_CACHE_TTL_MS = 60_000;
const PHONE_SEARCH_PAGE_SIZE = 250;

interface PhoneOrderCache {
  items: Order[];
  cursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
  fetchedAt: number;
}

let cachedRecentOrders: PhoneOrderCache | null = null;

/** Invalida o cache em memória de pedidos recentes usado na busca por telefone. */
export function invalidateRecentOrdersCache(): void {
  cachedRecentOrders = null;
}

/** Assina os pedidos compartilhados de uma data específica ordenados do mais recente ao mais antigo. */
export function subscribeOrdersByDate(
  _ownerId: string,
  operationDate: string,
  onData: (orders: Order[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const baseQuery = query(collection(db, COLLECTION_NAME), where('operationDate', '==', operationDate));
  return subscribeChunkedQuery(
    COLLECTION_NAME,
    baseQuery,
    (snap) => mapFirestoreDocToOrder(snap.id, snap.data(), operationDate, timestampToIso),
    (items) => onData([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    onError,
  );
}

/**
 * Busca o pedido mais recente correspondente ao telefone informado em lotes progressivos
 * (sem teto fixo), reaproveitando o cache entre consultas consecutivas.
 */
export async function findLatestOrderByPhone(rawPhone: string): Promise<Order | null> {
  if (normalizePhoneDigits(rawPhone).length < 8) return null;
  try {
    const now = Date.now();
    if (!cachedRecentOrders || now - cachedRecentOrders.fetchedAt > PHONE_CACHE_TTL_MS) {
      cachedRecentOrders = { items: [], cursor: null, hasMore: true, fetchedAt: now };
    }
    const baseQuery = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    while (true) {
      const found = findLatestCustomerOrderByPhone(cachedRecentOrders.items, rawPhone);
      if (found || !cachedRecentOrders.hasMore) return found;
      const prevCursor = cachedRecentOrders.cursor;
      const slice = await fetchPaginatedSlice(
        baseQuery,
        (d) => {
          const data = d.data();
          return mapFirestoreDocToOrder(d.id, data, String(data.operationDate ?? ''), timestampToIso);
        },
        prevCursor,
        PHONE_SEARCH_PAGE_SIZE,
      );
      cachedRecentOrders.items.push(...slice.items);
      cachedRecentOrders.cursor = slice.cursor;
      cachedRecentOrders.hasMore = slice.hasMore && slice.cursor !== prevCursor;
      cachedRecentOrders.fetchedAt = Date.now();
    }
  } catch {
    return null;
  }
}
