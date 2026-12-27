import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { Order } from '@/src/types/order';
import { findLatestCustomerOrderByPhone, normalizePhoneDigits } from '@/src/utils/customerLookup';
import { mapFirestoreDocToOrder } from '@/src/utils/orderMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'orders';
const PHONE_CACHE_TTL_MS = 60_000;
let cachedRecentOrders: { items: Order[]; fetchedAt: number } | null = null;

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
  const q = query(
    collection(db, COLLECTION_NAME),
    where('operationDate', '==', operationDate),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) =>
        mapFirestoreDocToOrder(snap.id, snap.data(), operationDate, timestampToIso),
      );
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/** Busca o pedido mais recente correspondente ao telefone informado para autocompletar dados do cliente. */
export async function findLatestOrderByPhone(rawPhone: string): Promise<Order | null> {
  if (normalizePhoneDigits(rawPhone).length < 8) return null;
  try {
    const now = Date.now();
    if (!cachedRecentOrders || now - cachedRecentOrders.fetchedAt > PHONE_CACHE_TTL_MS) {
      const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'), limit(250));
      const snap = await getDocs(q);
      const items = snap.docs.map((d) => {
        const data = d.data();
        return mapFirestoreDocToOrder(d.id, data, String(data.operationDate ?? ''), timestampToIso);
      });
      cachedRecentOrders = { items, fetchedAt: now };
    }
    return findLatestCustomerOrderByPhone(cachedRecentOrders.items, rawPhone);
  } catch {
    return null;
  }
}
