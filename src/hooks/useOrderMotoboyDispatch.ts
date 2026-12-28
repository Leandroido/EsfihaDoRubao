import { useState } from 'react';
import type { MotoboyExpenseAdjustment } from '@/src/services/orderMotoboyBatchService';
import type { OrderMotoboyMeta } from '@/src/services/orderService';
import type { DailyExpense } from '@/src/types/expense';
import type { Order, OrderStatus } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { resolveMotoboySelection } from '@/src/utils/expenseMath';
import { applyOrderMotoboyAssignment, deductOrderMotoboyFee } from '@/src/utils/motoboyDispatchActions';

export interface PendingMotoboyPick { order: Order; options: DailyExpense[]; mode: 'dispatch' | 'assign'; }
export interface OrderMotoboyAtomicOps {
  syncStatus: (id: string, status: OrderStatus, meta?: OrderMotoboyMeta | null, adj?: readonly MotoboyExpenseAdjustment[]) => Promise<boolean>;
  syncAssign: (id: string, meta: OrderMotoboyMeta | null, adj?: readonly MotoboyExpenseAdjustment[]) => Promise<boolean>;
  syncDelete: (id: string, adj?: readonly MotoboyExpenseAdjustment[]) => Promise<boolean>;
}
interface UseOrderMotoboyDispatchParams {
  orders: readonly Order[]; motoboys: readonly DailyExpense[]; isAdmin?: boolean;
  changeStatus: (orderId: string, nextStatus: OrderStatus, motoboyMeta?: OrderMotoboyMeta | null) => Promise<boolean>;
  assignMotoboy?: (orderId: string, motoboyMeta: OrderMotoboyMeta | null) => Promise<boolean>;
  incrementMotoboyFee: (entryId: string, deliveryFeeCents: number) => Promise<string | null>;
  adjustMotoboyFee?: (entryId: string, deltaCents: number) => Promise<string | null>;
  atomicOps?: OrderMotoboyAtomicOps;
}

/** Coordena seleção de motoboy, saída para entrega e dedução atômica de taxa ao cancelar, excluir ou editar. */
export function useOrderMotoboyDispatch({
  orders, motoboys, isAdmin = false, changeStatus, assignMotoboy, incrementMotoboyFee, adjustMotoboyFee, atomicOps,
}: UseOrderMotoboyDispatchParams) {
  const [pendingPick, setPendingPick] = useState<PendingMotoboyPick | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'info' | 'warning'>('info');
  const showNotice = (msg: string | null, tone: 'info' | 'warning' = 'info') => { setNotice(msg); setNoticeTone(tone); };

  const dispatchWithMotoboy = async (order: Order, motoboy: DailyExpense, prefix = '') => {
    setPendingPick(null);
    const feeDelta = order.deliveryFeeCents - (order.motoboyFeeAppliedCents ?? 0);
    const meta = { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: order.deliveryFeeCents };
    if (atomicOps) {
      if (!(await atomicOps.syncStatus(order.id, 'saiu_para_entrega', meta, feeDelta !== 0 ? [{ entryId: motoboy.id, deltaCents: feeDelta }] : []))) return;
    } else {
      if (!(await changeStatus(order.id, 'saiu_para_entrega', meta))) return;
      const feeErr = feeDelta < 0 ? await adjustMotoboyFee?.(motoboy.id, feeDelta) : await incrementMotoboyFee(motoboy.id, feeDelta);
      if (feeErr) { showNotice(feeErr, 'warning'); return; }
    }
    const feeNote = feeDelta > 0 ? ` (+ ${formatCents(feeDelta)} nos gastos)` : feeDelta < 0 ? ` (${formatCents(feeDelta)} ajustado nos gastos)` : '';
    showNotice(`${prefix}Pedido #${order.orderNumber} saiu com ${motoboy.expenseName}${feeNote}.`);
  };

  const applyAssignMotoboy = async (order: Order, motoboy: DailyExpense | null) => {
    setPendingPick(null);
    if (!assignMotoboy && !atomicOps) return;
    const feedback = await applyOrderMotoboyAssignment({
      order, motoboy, motoboys, isAdmin, assignMotoboy: assignMotoboy ?? (async () => false),
      incrementMotoboyFee, adjustMotoboyFee, syncAssignAtomic: atomicOps?.syncAssign,
    });
    showNotice(feedback.message, feedback.tone);
  };

  const cancelOrderWithDeduction = async (order: Order) => {
    const hasMotoboy = Boolean(order.motoboyExpenseTypeId) || (order.motoboyFeeAppliedCents ?? 0) > 0;
    if (atomicOps) {
      const plan = await deductOrderMotoboyFee(order, motoboys);
      const ok = await atomicOps.syncStatus(order.id, 'cancelado', hasMotoboy ? null : undefined, plan.entryId && plan.feeDeducted > 0 ? [{ entryId: plan.entryId, deltaCents: -plan.feeDeducted }] : []);
      if (ok && plan.feeDeducted > 0) showNotice(`Pedido #${order.orderNumber} cancelado e taxa de ${formatCents(plan.feeDeducted)} deduzida de ${plan.motoboyName}.`);
      return;
    }
    if (!(await changeStatus(order.id, 'cancelado', hasMotoboy ? null : undefined))) return;
    const result = await deductOrderMotoboyFee(order, motoboys, adjustMotoboyFee);
    if (result.error) showNotice(result.error, 'warning');
    else if (result.feeDeducted > 0) showNotice(`Pedido #${order.orderNumber} cancelado e taxa de ${formatCents(result.feeDeducted)} deduzida de ${result.motoboyName}.`);
  };

  const deductMotoboyOnDelete = async (order: Order) => {
    const res = await deductOrderMotoboyFee(order, motoboys, adjustMotoboyFee);
    if (res.error) showNotice(res.error, 'warning');
    else if (res.feeDeducted > 0) showNotice(`Pedido #${order.orderNumber} excluído e taxa de ${formatCents(res.feeDeducted)} deduzida de ${res.motoboyName}.`);
  };

  const deleteOrderWithMotoboy = async (order: Order, fallbackRemove: (id: string) => Promise<boolean>): Promise<boolean> => {
    if (!atomicOps) { const ok = await fallbackRemove(order.id); if (ok) await deductMotoboyOnDelete(order); return ok; }
    const plan = await deductOrderMotoboyFee(order, motoboys);
    const ok = await atomicOps.syncDelete(order.id, plan.entryId && plan.feeDeducted > 0 ? [{ entryId: plan.entryId, deltaCents: -plan.feeDeducted }] : []);
    if (ok && plan.feeDeducted > 0) showNotice(`Pedido #${order.orderNumber} excluído e taxa de ${formatCents(plan.feeDeducted)} deduzida de ${plan.motoboyName}.`);
    return ok;
  };

  const handleChangeStatus = (orderId: string, nextStatus: OrderStatus) => {
    showNotice(null);
    const order = orders.find((item) => item.id === orderId);
    if (order && nextStatus === 'cancelado') { void cancelOrderWithDeduction(order); return; }
    const isDeliveryInPrep = Boolean(order) && order?.status === 'em_preparo' && order.fulfillmentType !== 'retirada';
    const redirected = isDeliveryInPrep && nextStatus === 'concluido';
    const effectiveStatus: OrderStatus = redirected ? 'saiu_para_entrega' : nextStatus;
    if (!order || !isDeliveryInPrep || effectiveStatus !== 'saiu_para_entrega') { void changeStatus(orderId, effectiveStatus); return; }
    if (motoboys.length === 0) { showNotice('Registre um motoboy nos gastos do dia antes de marcar o pedido como saiu para entrega.', 'warning'); return; }
    const preselected = order.motoboyExpenseTypeId ? motoboys.find((m) => m.expenseTypeId === order.motoboyExpenseTypeId) : undefined;
    if (preselected) { void dispatchWithMotoboy(order, preselected, redirected ? 'Antes de concluir: ' : ''); return; }
    const res = resolveMotoboySelection(motoboys);
    if (res.mode === 'auto') void dispatchWithMotoboy(order, res.motoboy, redirected ? 'Antes de concluir: ' : '');
    else if (res.mode === 'pick') setPendingPick({ order, options: res.options, mode: 'dispatch' });
  };

  const requestSelectMotoboy = (order: Order) => {
    showNotice(null);
    if (order.fulfillmentType === 'retirada' || order.status === 'cancelado') return;
    if (motoboys.length === 0) { showNotice('Cadastre um motoboy nos gastos do dia para selecionar.', 'warning'); return; }
    if (!isAdmin && (order.motoboyFeeAppliedCents ?? 0) > 0) { showNotice('Apenas administradores podem trocar o motoboy após a taxa já ter sido somada.', 'warning'); return; }
    setPendingPick({ order, options: [...motoboys], mode: 'assign' });
  };

  return {
    pendingPick, notice, noticeTone, handleChangeStatus, requestSelectMotoboy, deductMotoboyOnDelete, deleteOrderWithMotoboy,
    confirmMotoboy: (m: DailyExpense | null) => { if (pendingPick) { if (pendingPick.mode === 'assign') void applyAssignMotoboy(pendingPick.order, m); else if (m) void dispatchWithMotoboy(pendingPick.order, m); } },
    cancelMotoboy: () => setPendingPick(null),
  };
}
