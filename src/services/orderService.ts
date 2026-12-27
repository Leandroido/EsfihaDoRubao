import { addDoc, collection, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { EditingOrderMeta, Order, OrderInput } from '@/src/types/order';
import { buildOrderPayload } from '@/src/utils/orderMapper';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { invalidateRecentOrdersCache } from './orderQueryService';

export { findLatestOrderByPhone, subscribeOrdersByDate } from './orderQueryService';
export { deleteOrder, settleCreditOrder, updateOrderStatus, type OrderMotoboyMeta } from './orderStatusService';

const COLLECTION_NAME = 'orders';

function isClientOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function swallowOfflineError(error: unknown, op: OperationType, path: string): void {
  try {
    handleFirestoreError(error, op, path);
  } catch {
    // Erro já registrado estruturalmente por handleFirestoreError.
  }
}

/** Registra um novo pedido com snapshot de preços e enfileira localmente se estiver offline. */
export async function createOrder(ownerId: string, input: OrderInput): Promise<Order> {
  const now = new Date();
  const payload = buildOrderPayload(ownerId, input, now);
  const data = { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };

  if (isClientOffline()) {
    const ref = doc(collection(db, COLLECTION_NAME));
    void setDoc(ref, data).catch((err) => swallowOfflineError(err, OperationType.CREATE, `${COLLECTION_NAME}/${ref.id}`));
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
    ...(payload.appNetProfitCents !== undefined
      ? { appNetProfitCents: payload.appNetProfitCents }
      : payload.channel === '99' || payload.channel === 'ifood'
        ? { appNetProfitCents: 0 }
        : {}),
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
    void promise.catch((err) => swallowOfflineError(err, OperationType.UPDATE, `${COLLECTION_NAME}/${meta.id}`));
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
