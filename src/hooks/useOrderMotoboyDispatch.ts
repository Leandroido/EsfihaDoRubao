import { useState } from 'react';
import type { OrderMotoboyMeta } from '@/src/services/orderService';
import type { DailyExpense } from '@/src/types/expense';
import type { Order, OrderStatus } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { resolveMotoboySelection } from '@/src/utils/expenseMath';
import { applyOrderMotoboyAssignment, deductOrderMotoboyFee } from '@/src/utils/motoboyDispatchActions';

export interface PendingMotoboyPick {
  order: Order;
  options: DailyExpense[];
  mode: 'dispatch' | 'assign';
}

interface UseOrderMotoboyDispatchParams {
  orders: readonly Order[];
  motoboys: readonly DailyExpense[];
  isAdmin?: boolean;
  changeStatus: (orderId: string, nextStatus: OrderStatus, motoboyMeta?: OrderMotoboyMeta | null) => Promise<boolean>;
  assignMotoboy?: (orderId: string, motoboyMeta: OrderMotoboyMeta | null) => Promise<boolean>;
  incrementMotoboyFee: (entryId: string, deliveryFeeCents: number) => Promise<string | null>;
  adjustMotoboyFee?: (entryId: string, deltaCents: number) => Promise<string | null>;
}

/** Coordena seleção de motoboy, saída para entrega e dedução de taxa ao cancelar ou excluir pedidos. */
export function useOrderMotoboyDispatch({
  orders, motoboys, isAdmin = false, changeStatus, assignMotoboy, incrementMotoboyFee, adjustMotoboyFee,
}: UseOrderMotoboyDispatchParams) {
  const [pendingPick, setPendingPick] = useState<PendingMotoboyPick | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'info' | 'warning'>('info');

  const showNotice = (msg: string | null, tone: 'info' | 'warning' = 'info') => { setNotice(msg); setNoticeTone(tone); };

  const dispatchWithMotoboy = async (order: Order, motoboy: DailyExpense, prefix = '') => {
    setPendingPick(null);
    const alreadyApplied = order.motoboyFeeAppliedCents ?? 0;
    const feeToAdd = Math.max(0, order.deliveryFeeCents - alreadyApplied);
    const ok = await changeStatus(order.id, 'saiu_para_entrega', {
      expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: alreadyApplied + feeToAdd,
    });
    if (!ok) return;
    const expenseError = await incrementMotoboyFee(motoboy.id, feeToAdd);
    if (expenseError) { showNotice(expenseError, 'warning'); return; }
    const feeNote = feeToAdd > 0 ? ` (+ ${formatCents(feeToAdd)} nos gastos)` : '';
    showNotice(`${prefix}Pedido #${order.orderNumber} saiu com ${motoboy.expenseName}${feeNote}.`);
  };

  const applyAssignMotoboy = async (order: Order, motoboy: DailyExpense | null) => {
    setPendingPick(null);
    if (!assignMotoboy) return;
    const feedback = await applyOrderMotoboyAssignment({
      order, motoboy, motoboys, isAdmin, assignMotoboy, incrementMotoboyFee, adjustMotoboyFee,
    });
    showNotice(feedback.message, feedback.tone);
  };

  const cancelOrderWithDeduction = async (order: Order) => {
    const hasMotoboy = Boolean(order.motoboyExpenseTypeId) || (order.motoboyFeeAppliedCents ?? 0) > 0;
    const ok = await changeStatus(order.id, 'cancelado', hasMotoboy ? null : undefined);
    if (!ok) return;
    const result = await deductOrderMotoboyFee(order, motoboys, adjustMotoboyFee);
    if (result.error) { showNotice(result.error, 'warning'); return; }
    if (result.feeDeducted > 0) {
      showNotice(`Pedido #${order.orderNumber} cancelado e taxa de ${formatCents(result.feeDeducted)} deduzida de ${result.motoboyName}.`);
    }
  };

  const deductMotoboyOnDelete = async (order: Order) => {
    const result = await deductOrderMotoboyFee(order, motoboys, adjustMotoboyFee);
    if (result.error) { showNotice(result.error, 'warning'); return; }
    if (result.feeDeducted > 0) {
      showNotice(`Pedido #${order.orderNumber} excluído e taxa de ${formatCents(result.feeDeducted)} deduzida de ${result.motoboyName}.`);
    }
  };

  const handleChangeStatus = (orderId: string, nextStatus: OrderStatus) => {
    showNotice(null);
    const order = orders.find((item) => item.id === orderId);
    if (order && nextStatus === 'cancelado') { void cancelOrderWithDeduction(order); return; }
    const isDeliveryInPrep = Boolean(order) && order?.status === 'em_preparo' && order.fulfillmentType !== 'retirada';
    const redirected = isDeliveryInPrep && nextStatus === 'concluido';
    const effectiveStatus: OrderStatus = redirected ? 'saiu_para_entrega' : nextStatus;
    const prefix = redirected ? 'Antes de concluir: ' : '';
    if (!order || !isDeliveryInPrep || effectiveStatus !== 'saiu_para_entrega') { void changeStatus(orderId, effectiveStatus); return; }
    if (motoboys.length === 0) {
      showNotice('Registre um motoboy nos gastos do dia antes de marcar o pedido como saiu para entrega.', 'warning');
      return;
    }
    const preselected = order.motoboyExpenseTypeId ? motoboys.find((m) => m.expenseTypeId === order.motoboyExpenseTypeId) : undefined;
    if (preselected) { void dispatchWithMotoboy(order, preselected, prefix); return; }
    const resolution = resolveMotoboySelection(motoboys);
    if (resolution.mode === 'auto') { void dispatchWithMotoboy(order, resolution.motoboy, prefix); return; }
    if (resolution.mode === 'pick') { setPendingPick({ order, options: resolution.options, mode: 'dispatch' }); return; }
  };

  const requestSelectMotoboy = (order: Order) => {
    showNotice(null);
    if (order.fulfillmentType === 'retirada' || order.status === 'cancelado') return;
    if (motoboys.length === 0) { showNotice('Cadastre um motoboy nos gastos do dia para selecionar.', 'warning'); return; }
    if (!isAdmin && (order.motoboyFeeAppliedCents ?? 0) > 0) { showNotice('Apenas administradores podem trocar o motoboy após a taxa já ter sido somada.', 'warning'); return; }
    setPendingPick({ order, options: [...motoboys], mode: 'assign' });
  };

  return {
    pendingPick, notice, noticeTone, handleChangeStatus, requestSelectMotoboy, deductMotoboyOnDelete,
    confirmMotoboy: (motoboy: DailyExpense | null) => {
      if (!pendingPick) return;
      if (pendingPick.mode === 'assign') { void applyAssignMotoboy(pendingPick.order, motoboy); return; }
      if (motoboy) void dispatchWithMotoboy(pendingPick.order, motoboy);
    },
    cancelMotoboy: () => setPendingPick(null),
  };
}
