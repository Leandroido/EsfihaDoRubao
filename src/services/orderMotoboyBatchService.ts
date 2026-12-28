import { doc, increment, runTransaction, serverTimestamp, writeBatch } from 'firebase/firestore';
import type { OrderStatus } from '@/src/types/order';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { invalidateRecentOrdersCache } from './orderQueryService';
import type { OrderMotoboyMeta } from './orderStatusService';

export interface MotoboyExpenseAdjustment { entryId: string; deltaCents: number; }
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

function buildMotoboyOrderFields(status: OrderStatus, motoboyMeta?: OrderMotoboyMeta | null): Record<string, unknown> {
  if (motoboyMeta && status === 'saiu_para_entrega') {
    return {
      motoboyExpenseTypeId: String(motoboyMeta.expenseTypeId ?? '').trim().slice(0, 128),
      motoboyName: String(motoboyMeta.name ?? '').trim().slice(0, 80),
      motoboyFeeAppliedCents: Math.min(1_000_000, Math.max(0, Math.trunc(Number.isFinite(motoboyMeta.feeAppliedCents) ? motoboyMeta.feeAppliedCents : 0))),
    };
  }
  return motoboyMeta === null && status === 'cancelado' ? { motoboyExpenseTypeId: null, motoboyName: null, motoboyFeeAppliedCents: 0 } : {};
}

async function runAtomicOrderAndExpenses(
  orderPath: string,
  orderOp: { type: 'update'; payload: Record<string, unknown> } | { type: 'delete' },
  adjustments: readonly MotoboyExpenseAdjustment[],
  errorOp: OperationType,
): Promise<void> {
  const validAdj = adjustments.filter((a) => a.entryId && Math.trunc(a.deltaCents) !== 0);
  const orderRef = doc(db, 'orders', orderPath);
  if (isOffline()) {
    const batch = writeBatch(db);
    if (orderOp.type === 'delete') batch.delete(orderRef);
    else batch.update(orderRef, { ...orderOp.payload, updatedAt: serverTimestamp() });
    for (const adj of validAdj) {
      batch.update(doc(db, 'dailyExpenses', adj.entryId), { amountCents: increment(Math.trunc(adj.deltaCents)), updatedAt: serverTimestamp() });
    }
    void batch.commit().catch((err) => { try { handleFirestoreError(err, errorOp, `orders/${orderPath}`); } catch { /* registrado */ } });
    return;
  }
  try {
    await runTransaction(db, async (tx) => {
      const snaps = await Promise.all(validAdj.map((adj) => tx.get(doc(db, 'dailyExpenses', adj.entryId))));
      if (orderOp.type === 'delete') tx.delete(orderRef);
      else tx.update(orderRef, { ...orderOp.payload, updatedAt: serverTimestamp() });
      validAdj.forEach((adj, idx) => {
        const snap = snaps[idx];
        if (!snap?.exists()) return;
        const next = Math.min(1_000_000, Math.max(0, Math.trunc(Number(snap.data().amountCents ?? 0) + adj.deltaCents)));
        tx.update(doc(db, 'dailyExpenses', adj.entryId), { amountCents: next, updatedAt: serverTimestamp() });
      });
    });
    invalidateRecentOrdersCache();
  } catch (error) { handleFirestoreError(error, errorOp, `orders/${orderPath}`); }
}

/** Atualiza status do pedido e ajusta o saldo do motoboy atomicamente na mesma transação. */
export async function syncOrderStatusWithMotoboy(
  orderId: string, status: OrderStatus, motoboyMeta?: OrderMotoboyMeta | null, adjustments: readonly MotoboyExpenseAdjustment[] = [],
): Promise<void> {
  await runAtomicOrderAndExpenses(orderId, { type: 'update', payload: { status, ...buildMotoboyOrderFields(status, motoboyMeta) } }, adjustments, OperationType.UPDATE);
}

/** Vincula/troca motoboy do pedido e sincroniza os gastos dos motoboys envolvidos atomicamente. */
export async function syncOrderAssignWithMotoboy(
  orderId: string, motoboyMeta: OrderMotoboyMeta | null, adjustments: readonly MotoboyExpenseAdjustment[] = [],
): Promise<void> {
  const payload = motoboyMeta ? buildMotoboyOrderFields('saiu_para_entrega', motoboyMeta) : { motoboyExpenseTypeId: null, motoboyName: null, motoboyFeeAppliedCents: 0 };
  await runAtomicOrderAndExpenses(orderId, { type: 'update', payload }, adjustments, OperationType.UPDATE);
}

/** Exclui o pedido e estorna a taxa do motoboy atomicamente na mesma transação. */
export async function syncOrderDeleteWithMotoboy(orderId: string, adjustments: readonly MotoboyExpenseAdjustment[] = []): Promise<void> {
  await runAtomicOrderAndExpenses(orderId, { type: 'delete' }, adjustments, OperationType.DELETE);
}
