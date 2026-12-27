import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { EditingOrderMeta, Order, OrderInput, OrderStatus, SettledPaymentMethod } from '@/src/types/order';
import { findLatestCustomerOrderByPhone, normalizePhoneDigits } from '@/src/utils/customerLookup';
import { buildOrderPayload, mapFirestoreDocToOrder } from '@/src/utils/orderMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'orders';
const PHONE_CACHE_TTL_MS = 60_000;
let cachedRecentOrders: { items: Order[]; fetchedAt: number } | null = null;

function invalidateRecentOrdersCache(): void {
  cachedRecentOrders = null;
}

function isClientOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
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

/** Registra um novo pedido com snapshot de preços e enfileira localmente se estiver offline. */
export async function createOrder(ownerId: string, input: OrderInput): Promise<Order> {
  const now = new Date();
  const payload = buildOrderPayload(ownerId, input, now);
  const data = {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (isClientOffline()) {
    const ref = doc(collection(db, COLLECTION_NAME));
    void setDoc(ref, data).catch((error) => {
      try {
        handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_NAME}/${ref.id}`);
      } catch {
        // Erro já registrado estruturalmente por handleFirestoreError.
      }
    });
    return { ...payload, id: ref.id, createdAt: now.toISOString(), updatedAt: now.toISOString() };
  }

  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), data);
    invalidateRecentOrdersCache();
    return { ...payload, id: ref.id, createdAt: now.toISOString(), updatedAt: now.toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

/** Atualiza os dados editáveis de um pedido em preparo preservando campos imutáveis. */
export async function updateOrder(meta: EditingOrderMeta, input: OrderInput): Promise<Order> {
  const now = new Date();
  const payload = buildOrderPayload(meta.ownerId, input, now);
  const editableFields = {
    channel: payload.channel,
    fulfillmentType: payload.fulfillmentType,
    items: payload.items,
    customerName: payload.customerName,
    customerPhone: payload.customerPhone,
    address: payload.address,
    subtotalCents: payload.subtotalCents,
    deliveryFeeCents: payload.deliveryFeeCents,
    discountCents: payload.discountCents,
    appNetProfitCents: payload.appNetProfitCents ?? 0,
    totalCents: payload.totalCents,
    paymentMethod: payload.paymentMethod,
    ...(payload.paymentMethod === 'a_prazo'
      ? { creditPaid: false, creditPaidAt: null, creditSettledMethod: null }
      : {}),
    changeForCents: payload.changeForCents,
    changeDueCents: payload.changeDueCents,
    notes: payload.notes,
    updatedAt: serverTimestamp(),
  };

  const promise = updateDoc(doc(db, COLLECTION_NAME, meta.id), editableFields);
  const updatedOrder: Order = {
    ...payload,
    id: meta.id,
    orderNumber: meta.orderNumber,
    operationDate: meta.operationDate,
    status: 'em_preparo',
    ownerId: meta.ownerId,
    createdAt: meta.createdAt,
    updatedAt: now.toISOString(),
  };

  if (isClientOffline()) {
    void promise.catch((error) => {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${meta.id}`);
      } catch {
        // Erro já registrado estruturalmente por handleFirestoreError.
      }
    });
    return updatedOrder;
  }

  try {
    await promise;
    invalidateRecentOrdersCache();
    return updatedOrder;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${meta.id}`);
  }
}

/** Atualiza apenas o status operacional de um pedido existente (enfileira offline se necessário). */
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const promise = updateDoc(doc(db, COLLECTION_NAME, orderId), { status, updatedAt: serverTimestamp() });
  if (isClientOffline()) {
    void promise.catch((error) => {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`);
      } catch {
        // Erro já registrado estruturalmente por handleFirestoreError.
      }
    });
    return;
  }
  try {
    await promise;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`);
  }
}

/** Exclui permanentemente um pedido do Firestore (uso exclusivo de administradores). */
export async function deleteOrder(orderId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, orderId));
    invalidateRecentOrdersCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${orderId}`);
  }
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
        const opDate = String(data.operationDate ?? '');
        return mapFirestoreDocToOrder(d.id, data, opDate, timestampToIso);
      });
      cachedRecentOrders = { items, fetchedAt: now };
    }
    return findLatestCustomerOrderByPhone(cachedRecentOrders.items, rawPhone);
  } catch {
    return null;
  }
}

/** Dá baixa em uma venda feita a prazo registrando a forma de pagamento recebida. */
export async function settleCreditOrder(
  orderId: string,
  settledMethod: SettledPaymentMethod,
): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, orderId), {
      creditPaid: true,
      creditPaidAt: serverTimestamp(),
      creditSettledMethod: settledMethod,
      updatedAt: serverTimestamp(),
    });
    invalidateRecentOrdersCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`);
  }
}
