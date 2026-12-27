import { deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { OrderStatus, SettledPaymentMethod } from '@/src/types/order';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { invalidateRecentOrdersCache } from './orderQueryService';

const COLLECTION_NAME = 'orders';

function isClientOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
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
