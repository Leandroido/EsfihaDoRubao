import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { Order, OrderInput, OrderStatus } from '@/src/types/order';
import { buildOrderPayload, mapFirestoreDocToOrder } from '@/src/utils/orderMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'orders';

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

/** Registra um novo pedido com snapshot de preços e retorna o objeto pronto para impressão. */
export async function createOrder(ownerId: string, input: OrderInput): Promise<Order> {
  const now = new Date();
  const payload = buildOrderPayload(ownerId, input, now);
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...payload, id: ref.id, createdAt: now.toISOString(), updatedAt: now.toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

/** Atualiza apenas o status operacional de um pedido existente. */
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, orderId), { status, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`);
  }
}

/** Exclui permanentemente um pedido do Firestore (uso exclusivo de administradores). */
export async function deleteOrder(orderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${orderId}`);
  }
}
