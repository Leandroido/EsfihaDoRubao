import { collection, doc, runTransaction, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { EditingOrderMeta, Order, OrderInput } from '@/src/types/order';
import { buildOrderPayload } from '@/src/utils/orderMapper';
import { auth, db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { collectOrderErrorDiagnostics } from './orderErrorDiagnostics';
import { invalidateRecentOrdersCache } from './orderQueryService';

export { findLatestOrderByPhone, subscribeOrdersByDate } from './orderQueryService';
export { assignOrderMotoboy, deleteOrder, settleCreditOrder, updateOrderStatus, type OrderMotoboyMeta } from './orderStatusService';

const COLLECTION_NAME = 'orders';
const COUNTERS_COLLECTION = 'dailyOrderCounters';
const isClientOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

function swallowOfflineError(error: unknown, op: OperationType, path: string, ctx?: Record<string, unknown>): void {
  try { handleFirestoreError(error, op, path, ctx); } catch { /* Erro já registrado. */ }
}

/** Registra um novo pedido com numeração sequencial diária atômica (fallback local offline). */
export async function createOrder(ownerId: string, input: OrderInput): Promise<Order> {
  const now = new Date();
  const payload = buildOrderPayload(ownerId, input, now);
  const data = { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  const diag = (err: unknown) => collectOrderErrorDiagnostics(payload as Record<string, unknown>, auth.currentUser, err);

  if (isClientOffline()) {
    const ref = doc(collection(db, COLLECTION_NAME));
    void setDoc(ref, data).catch(async (err) => swallowOfflineError(err, OperationType.CREATE, `${COLLECTION_NAME}/${ref.id}`, await diag(err)));
    return { ...payload, id: ref.id, createdAt: now.toISOString(), updatedAt: now.toISOString() };
  }

  try {
    const created = await runTransaction(db, async (tx) => {
      const counterRef = doc(db, COUNTERS_COLLECTION, payload.operationDate);
      const counterSnap = await tx.get(counterRef);
      const nextNum = counterSnap.exists() ? Math.max(1, Math.trunc(Number(counterSnap.data().lastNumber ?? 0)) + 1) : 1;
      const orderNumber = String(nextNum).padStart(3, '0');
      const orderRef = doc(collection(db, COLLECTION_NAME));
      if (counterSnap.exists()) tx.update(counterRef, { lastNumber: nextNum, updatedAt: serverTimestamp() });
      else tx.set(counterRef, { operationDate: payload.operationDate, lastNumber: 1, updatedAt: serverTimestamp() });
      tx.set(orderRef, { ...data, orderNumber });
      return { id: orderRef.id, orderNumber };
    });
    invalidateRecentOrdersCache();
    return { ...payload, id: created.id, orderNumber: created.orderNumber, createdAt: now.toISOString(), updatedAt: now.toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME, await diag(error));
  }
}

/** Atualiza pedido em preparo preservando campos imutáveis e limpando vínculo de motoboy se virar retirada. */
export async function updateOrder(meta: EditingOrderMeta, input: OrderInput): Promise<Order> {
  const now = new Date();
  const payload = buildOrderPayload(meta.ownerId, input, now);
  const clearMotoboy = payload.fulfillmentType === 'retirada' && (meta.motoboyExpenseTypeId || meta.motoboyName)
    ? { motoboyExpenseTypeId: null, motoboyName: null } : {};
  const preservedMotoboy = payload.fulfillmentType === 'retirada'
    ? clearMotoboy
    : { ...(meta.motoboyExpenseTypeId !== undefined ? { motoboyExpenseTypeId: meta.motoboyExpenseTypeId } : {}), ...(meta.motoboyName !== undefined ? { motoboyName: meta.motoboyName } : {}) };
  const appFields = payload.appNetProfitCents !== undefined
    ? { appNetProfitCents: payload.appNetProfitCents }
    : payload.channel === '99' || payload.channel === 'ifood' ? { appNetProfitCents: 0 } : {};
  const creditFields = payload.paymentMethod === 'a_prazo' || meta.paymentMethod === 'a_prazo'
    ? { creditPaid: false, creditPaidAt: null, creditSettledMethod: null } : {};
  const editableFields = {
    status: 'em_preparo' as const, channel: payload.channel, fulfillmentType: payload.fulfillmentType,
    items: payload.items, customerName: payload.customerName, customerPhone: payload.customerPhone,
    address: payload.address, subtotalCents: payload.subtotalCents, deliveryFeeCents: payload.deliveryFeeCents,
    discountCents: payload.discountCents, ...appFields, appCustomerPaidCents: payload.appCustomerPaidCents ?? null,
    totalCents: payload.totalCents, paymentMethod: payload.paymentMethod, ...creditFields,
    changeForCents: payload.changeForCents, changeDueCents: payload.changeDueCents,
    ...(payload.packagingCostCents !== undefined ? { packagingCostCents: payload.packagingCostCents } : {}),
    ...(payload.packagingBreakdown !== undefined ? { packagingBreakdown: payload.packagingBreakdown } : {}),
    notes: payload.notes, ...clearMotoboy, updatedAt: serverTimestamp(),
  };
  const diagPayload = { orderNumber: meta.orderNumber, operationDate: meta.operationDate, ownerId: meta.ownerId, ...editableFields };
  const diag = (err: unknown) => collectOrderErrorDiagnostics(diagPayload as Record<string, unknown>, auth.currentUser, err, meta.id);
  const updatedOrder: Order = {
    ...payload, ...preservedMotoboy, id: meta.id, orderNumber: meta.orderNumber, operationDate: meta.operationDate,
    status: 'em_preparo', ownerId: meta.ownerId, createdAt: meta.createdAt, updatedAt: now.toISOString(),
  };

  if (isClientOffline()) {
    void updateDoc(doc(db, COLLECTION_NAME, meta.id), editableFields)
      .catch(async (err) => swallowOfflineError(err, OperationType.UPDATE, `${COLLECTION_NAME}/${meta.id}`, await diag(err)));
    return updatedOrder;
  }

  try {
    await updateDoc(doc(db, COLLECTION_NAME, meta.id), editableFields);
    invalidateRecentOrdersCache();
    return updatedOrder;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${meta.id}`, await diag(error));
  }
}
