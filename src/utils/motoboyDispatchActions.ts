import type { MotoboyExpenseAdjustment } from '@/src/services/orderMotoboyBatchService';
import type { OrderMotoboyMeta } from '@/src/services/orderService';
import type { DailyExpense } from '@/src/types/expense';
import type { Order } from '@/src/types/order';
import { formatCents } from './currency';

export interface AssignMotoboyParams {
  order: Order;
  motoboy: DailyExpense | null;
  motoboys: readonly DailyExpense[];
  isAdmin: boolean;
  assignMotoboy: (orderId: string, motoboyMeta: OrderMotoboyMeta | null) => Promise<boolean>;
  incrementMotoboyFee: (entryId: string, deliveryFeeCents: number) => Promise<string | null>;
  adjustMotoboyFee?: (entryId: string, deltaCents: number) => Promise<string | null>;
  syncAssignAtomic?: (orderId: string, meta: OrderMotoboyMeta | null, adjustments: readonly MotoboyExpenseAdjustment[]) => Promise<boolean>;
}

export interface MotoboyActionFeedback {
  message: string | null;
  tone: 'info' | 'warning';
}

/** Executa vínculo/troca de motoboy mantendo os gastos do dia sincronizados (atômico quando disponível). */
export async function applyOrderMotoboyAssignment({
  order, motoboy, motoboys, isAdmin, assignMotoboy, incrementMotoboyFee, adjustMotoboyFee, syncAssignAtomic,
}: AssignMotoboyParams): Promise<MotoboyActionFeedback> {
  const alreadyApplied = order.motoboyFeeAppliedCents ?? 0;
  const prevId = order.motoboyExpenseTypeId ?? null;
  const prevEntry = prevId ? motoboys.find((m) => m.expenseTypeId === prevId) : undefined;

  if (motoboy && prevId === motoboy.expenseTypeId) {
    const diff = order.status === 'em_preparo' ? 0 : Math.max(0, order.deliveryFeeCents - alreadyApplied);
    if (diff === 0) return { message: null, tone: 'info' };
    const nextMeta = { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: alreadyApplied + diff };
    if (syncAssignAtomic) {
      const ok = await syncAssignAtomic(order.id, nextMeta, [{ entryId: motoboy.id, deltaCents: diff }]);
      return { message: ok ? `Taxa de ${formatCents(diff)} somada para ${motoboy.expenseName}.` : null, tone: 'info' };
    }
    if (!(await assignMotoboy(order.id, nextMeta))) return { message: null, tone: 'info' };
    const err = await incrementMotoboyFee(motoboy.id, diff);
    return { message: err ?? `Taxa de ${formatCents(diff)} somada para ${motoboy.expenseName}.`, tone: err ? 'warning' : 'info' };
  }

  if (order.status === 'em_preparo' && alreadyApplied === 0) {
    const meta = motoboy ? { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: 0 } : null;
    const ok = syncAssignAtomic ? await syncAssignAtomic(order.id, meta, []) : await assignMotoboy(order.id, meta);
    return ok ? { message: motoboy ? `${motoboy.expenseName} vinculado ao pedido #${order.orderNumber}.` : `Vínculo de motoboy removido do pedido #${order.orderNumber}.`, tone: 'info' } : { message: null, tone: 'info' };
  }

  if (alreadyApplied > 0 && (!isAdmin || (!adjustMotoboyFee && !syncAssignAtomic))) {
    return { message: 'Apenas administradores podem trocar o motoboy após a taxa já ter sido somada.', tone: 'warning' };
  }

  const nextFee = motoboy ? (order.status === 'em_preparo' ? 0 : Math.max(0, order.deliveryFeeCents)) : 0;
  const meta = motoboy ? { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: nextFee } : null;
  const adjustments: MotoboyExpenseAdjustment[] = [
    ...(alreadyApplied > 0 && prevEntry ? [{ entryId: prevEntry.id, deltaCents: -alreadyApplied }] : []),
    ...(motoboy && nextFee > 0 ? [{ entryId: motoboy.id, deltaCents: nextFee }] : []),
  ];

  if (syncAssignAtomic) {
    const ok = await syncAssignAtomic(order.id, meta, adjustments);
    return ok ? { message: motoboy ? `${motoboy.expenseName} vinculado ao pedido #${order.orderNumber}.` : `Vínculo de motoboy removido do pedido #${order.orderNumber}.`, tone: 'info' } : { message: null, tone: 'info' };
  }

  if (!(await assignMotoboy(order.id, meta))) return { message: null, tone: 'info' };
  if (alreadyApplied > 0 && prevEntry && adjustMotoboyFee) {
    const err = await adjustMotoboyFee(prevEntry.id, -alreadyApplied);
    if (err) return { message: err, tone: 'warning' };
  }
  if (motoboy && nextFee > 0) {
    const err = await incrementMotoboyFee(motoboy.id, nextFee);
    if (err) return { message: err, tone: 'warning' };
  }
  return { message: motoboy ? `${motoboy.expenseName} vinculado ao pedido #${order.orderNumber}.` : `Vínculo de motoboy removido do pedido #${order.orderNumber}.`, tone: 'info' };
}

/** Calcula e executa dedução da taxa do motoboy ao cancelar ou excluir pedido. */
export async function deductOrderMotoboyFee(
  order: Order,
  motoboys: readonly DailyExpense[],
  adjustMotoboyFee?: (entryId: string, deltaCents: number) => Promise<string | null>,
): Promise<{ feeDeducted: number; motoboyName: string; entryId: string | null; error: string | null }> {
  const feeToDeduct = Math.max(0, Math.trunc(order.motoboyFeeAppliedCents ?? 0));
  const motoboyId = order.motoboyExpenseTypeId ?? null;
  if (feeToDeduct <= 0 || !motoboyId) return { feeDeducted: 0, motoboyName: '', entryId: null, error: null };
  const entry = motoboys.find((m) => m.expenseTypeId === motoboyId);
  const motoboyName = entry?.expenseName ?? order.motoboyName ?? 'motoboy';
  if (!entry || !adjustMotoboyFee) return { feeDeducted: entry ? feeToDeduct : 0, motoboyName, entryId: entry?.id ?? null, error: null };
  const error = await adjustMotoboyFee(entry.id, -feeToDeduct);
  return { feeDeducted: error ? 0 : feeToDeduct, motoboyName, entryId: entry.id, error };
}
