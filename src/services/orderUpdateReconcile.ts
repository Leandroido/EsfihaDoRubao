import { collection, doc, getDocs, limit, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';
import type { EditingOrderMeta } from '@/src/types/order';
import { db } from './firebaseConfig';

export interface ReconcileMotoboyResult {
  patch: Record<string, unknown>;
  motoboyExpenseTypeId: string | null;
  feeDeltaCents: number;
}

/** Calcula ajustes nos campos de motoboy e diferença de taxa quando um pedido reaberto é editado. */
export function resolveEditedMotoboyReconciliation(
  meta: EditingOrderMeta,
  fulfillmentType: 'delivery' | 'retirada',
  nextDeliveryFeeCents: number,
): ReconcileMotoboyResult {
  const applied = Math.max(0, Math.trunc(meta.motoboyFeeAppliedCents ?? 0));
  const motoboyId = meta.motoboyExpenseTypeId ?? null;
  if (fulfillmentType === 'retirada' && (applied > 0 || motoboyId)) {
    return {
      patch: { motoboyExpenseTypeId: null, motoboyName: null, motoboyFeeAppliedCents: 0 },
      motoboyExpenseTypeId: motoboyId,
      feeDeltaCents: applied > 0 ? -applied : 0,
    };
  }
  if (fulfillmentType === 'delivery' && applied > 0 && nextDeliveryFeeCents < applied) {
    const safeNext = Math.max(0, Math.trunc(nextDeliveryFeeCents));
    return {
      patch: { motoboyFeeAppliedCents: safeNext },
      motoboyExpenseTypeId: motoboyId,
      feeDeltaCents: safeNext - applied,
    };
  }
  return { patch: {}, motoboyExpenseTypeId: null, feeDeltaCents: 0 };
}

/** Atualiza o pedido e estorna atomicamente diferença de taxa do motoboy nos gastos do dia. */
export async function updateOrderWithMotoboyReconcile(
  orderId: string,
  editableFields: Record<string, unknown>,
  operationDate: string,
  motoboyExpenseTypeId: string,
  feeDeltaCents: number,
): Promise<void> {
  const expenseSnap = await getDocs(
    query(
      collection(db, 'dailyExpenses'),
      where('operationDate', '==', operationDate),
      where('expenseTypeId', '==', motoboyExpenseTypeId),
      where('expenseRole', '==', 'motoboy'),
      limit(1),
    ),
  );
  const expenseDoc = expenseSnap.docs[0];
  const orderRef = doc(db, 'orders', orderId);
  if (!expenseDoc || feeDeltaCents === 0) {
    await runTransaction(db, async (tx) => { tx.update(orderRef, editableFields); });
    return;
  }
  const expenseRef = doc(db, 'dailyExpenses', expenseDoc.id);
  await runTransaction(db, async (tx) => {
    const freshExpense = await tx.get(expenseRef);
    tx.update(orderRef, editableFields);
    if (!freshExpense.exists()) return;
    const current = Number(freshExpense.data().amountCents ?? 0);
    const nextAmount = Math.min(1_000_000, Math.max(0, Math.trunc(current + feeDeltaCents)));
    tx.update(expenseRef, { amountCents: nextAmount, updatedAt: serverTimestamp() });
  });
}
