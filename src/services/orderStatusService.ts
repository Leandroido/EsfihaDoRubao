import { deleteDoc, deleteField, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { Order, OrderStatus, SettledPaymentMethod } from '@/src/types/order';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { invalidateRecentOrdersCache } from './orderQueryService';

const COLLECTION_NAME = 'orders';
const isClientOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** Dados opcionais do motoboy vinculado ao despachar o pedido para entrega. */
export interface OrderMotoboyMeta {
  expenseTypeId: string;
  name: string;
}

type OrderTimingSnapshot = Partial<Pick<Order, 'status' | 'readyAt' | 'dispatchedAt' | 'deliveredAt'>>;

function buildTimestampPatch(status: OrderStatus, existing?: OrderTimingSnapshot): Record<string, unknown> {
  if (status === 'pronto') return !existing?.readyAt ? { readyAt: serverTimestamp() } : {};
  if (status === 'saiu_para_entrega') {
    return {
      ...(!existing?.readyAt ? { readyAt: serverTimestamp() } : {}),
      ...(!existing?.dispatchedAt ? { dispatchedAt: serverTimestamp() } : {}),
    };
  }
  if (status === 'concluido') {
    return {
      completedAt: serverTimestamp(),
      ...(!existing?.deliveredAt ? { deliveredAt: serverTimestamp() } : {}),
      ...(!existing?.readyAt ? { readyAt: serverTimestamp() } : {}),
      ...(!existing?.dispatchedAt ? { dispatchedAt: serverTimestamp() } : {}),
    };
  }
  return {};
}

async function runOrderUpdate(orderId: string, data: Record<string, unknown>): Promise<void> {
  const promise = updateDoc(doc(db, COLLECTION_NAME, orderId), { ...data, updatedAt: serverTimestamp() });
  if (isClientOffline()) {
    void promise.catch((error) => { try { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`); } catch { /* registrado */ } });
    return;
  }
  try { await promise; } catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`); }
}

/** Atualiza o status operacional gravando timestamps reais ou removendo-os via deleteField() ao desfazer saída. */
export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  motoboyMeta?: OrderMotoboyMeta | null,
  existingOrder?: OrderTimingSnapshot,
): Promise<void> {
  const isRollbackFromDispatch = status === 'em_preparo' && (motoboyMeta === null || existingOrder?.status === 'saiu_para_entrega' || existingOrder?.status === 'concluido');
  const isRollbackFromReady = status === 'em_preparo' && existingOrder?.status === 'pronto';
  const motoboyFields = status === 'saiu_para_entrega' && motoboyMeta
    ? { motoboyExpenseTypeId: String(motoboyMeta.expenseTypeId ?? '').trim().slice(0, 128), motoboyName: String(motoboyMeta.name ?? '').trim().slice(0, 80) }
    : isRollbackFromDispatch || (motoboyMeta === null && (status === 'cancelado' || status === 'saiu_para_entrega'))
      ? { motoboyExpenseTypeId: null, motoboyName: null }
      : {};
  const clearTimings = isRollbackFromDispatch ? { readyAt: deleteField(), dispatchedAt: deleteField(), deliveredAt: deleteField() } : isRollbackFromReady ? { readyAt: deleteField() } : {};
  const reopenFields = status === 'em_preparo' ? { completedAt: null, ...clearTimings } : {};
  await runOrderUpdate(orderId, { status, ...buildTimestampPatch(status, existingOrder), ...reopenFields, ...motoboyFields });
}

/** Registra o momento em que um pedido em preparo ficou pronto para retirada ou saída. */
export async function markOrderReady(orderId: string): Promise<void> {
  await runOrderUpdate(orderId, { readyAt: serverTimestamp() });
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

/** Dá baixa em uma venda feita a prazo registrando a forma de pagamento recebida. */
export async function settleCreditOrder(orderId: string, settledMethod: SettledPaymentMethod): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, orderId), {
      creditPaid: true, creditPaidAt: serverTimestamp(), creditSettledMethod: settledMethod, updatedAt: serverTimestamp(),
    });
    invalidateRecentOrdersCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`);
  }
}

/** Vincula, troca ou remove o motoboy de um pedido sem alterar o status operacional. */
export async function assignOrderMotoboy(orderId: string, motoboyMeta: OrderMotoboyMeta | null): Promise<void> {
  const payload = motoboyMeta
    ? { motoboyExpenseTypeId: String(motoboyMeta.expenseTypeId ?? '').trim().slice(0, 128), motoboyName: String(motoboyMeta.name ?? '').trim().slice(0, 80) }
    : { motoboyExpenseTypeId: null, motoboyName: null };
  await runOrderUpdate(orderId, payload);
}
