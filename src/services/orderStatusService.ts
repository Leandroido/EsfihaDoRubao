import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { OrderStatus, SettledPaymentMethod } from '@/src/types/order';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { invalidateRecentOrdersCache } from './orderQueryService';

const COLLECTION_NAME = 'orders';

function isClientOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Dados opcionais do motoboy vinculado ao despachar o pedido para entrega. */
export interface OrderMotoboyMeta {
  expenseTypeId: string;
  name: string;
  feeAppliedCents: number;
}

/** Atualiza o status operacional de um pedido existente e opcionalmente grava ou limpa o motoboy vinculado. */
export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  motoboyMeta?: OrderMotoboyMeta | null,
): Promise<void> {
  const extra = motoboyMeta && status === 'saiu_para_entrega'
    ? {
        motoboyExpenseTypeId: String(motoboyMeta.expenseTypeId ?? '').trim().slice(0, 128),
        motoboyName: String(motoboyMeta.name ?? '').trim().slice(0, 80),
        motoboyFeeAppliedCents: Math.min(1_000_000, Math.max(0, Math.trunc(Number.isFinite(motoboyMeta.feeAppliedCents) ? motoboyMeta.feeAppliedCents : 0))),
      }
    : motoboyMeta === null && status === 'cancelado'
      ? { motoboyExpenseTypeId: null, motoboyName: null, motoboyFeeAppliedCents: 0 }
      : {};
  const promise = updateDoc(doc(db, COLLECTION_NAME, orderId), { status, ...extra, updatedAt: serverTimestamp() });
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

/** Vincula, troca ou remove o motoboy de um pedido sem alterar o status operacional. */
export async function assignOrderMotoboy(orderId: string, motoboyMeta: OrderMotoboyMeta | null): Promise<void> {
  const payload = motoboyMeta
    ? {
        motoboyExpenseTypeId: String(motoboyMeta.expenseTypeId ?? '').trim().slice(0, 128),
        motoboyName: String(motoboyMeta.name ?? '').trim().slice(0, 80),
        motoboyFeeAppliedCents: Math.min(1_000_000, Math.max(0, Math.trunc(Number.isFinite(motoboyMeta.feeAppliedCents) ? motoboyMeta.feeAppliedCents : 0))),
      }
    : { motoboyExpenseTypeId: null, motoboyName: null, motoboyFeeAppliedCents: 0 };
  const promise = updateDoc(doc(db, COLLECTION_NAME, orderId), { ...payload, updatedAt: serverTimestamp() });
  if (isClientOffline()) {
    void promise.catch((error) => { try { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`); } catch { /* registrado */ } });
    return;
  }
  try { await promise; } catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${orderId}`); }
}
