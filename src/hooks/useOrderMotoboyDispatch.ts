import { useState } from 'react';
import type { OrderMotoboyMeta } from '@/src/services/orderService';
import type { DailyExpense } from '@/src/types/expense';
import type { Order, OrderStatus } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { resolveMotoboySelection } from '@/src/utils/expenseMath';

export interface PendingMotoboyPick {
  order: Order;
  options: DailyExpense[];
  mode: 'dispatch' | 'assign';
}

interface UseOrderMotoboyDispatchParams {
  orders: readonly Order[];
  motoboys: readonly DailyExpense[];
  isAdmin?: boolean;
  changeStatus: (orderId: string, nextStatus: OrderStatus, motoboyMeta?: OrderMotoboyMeta) => Promise<boolean>;
  assignMotoboy?: (orderId: string, motoboyMeta: OrderMotoboyMeta | null) => Promise<boolean>;
  incrementMotoboyFee: (entryId: string, deliveryFeeCents: number) => Promise<string | null>;
  adjustMotoboyFee?: (entryId: string, deltaCents: number) => Promise<string | null>;
}

/** Coordena seleção manual/automática de motoboy e impede concluir delivery em preparo sem sair para entrega. */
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
    if (expenseError) { setNotice(expenseError); return; }
    const feeNote = feeToAdd > 0 ? ` (+ ${formatCents(feeToAdd)} nos gastos)` : '';
    setNotice(`${prefix}Pedido #${order.orderNumber} saiu com ${motoboy.expenseName}${feeNote}.`);
  };

  const applyAssignMotoboy = async (order: Order, motoboy: DailyExpense | null) => {
    setPendingPick(null);
    if (!assignMotoboy) return;
    const alreadyApplied = order.motoboyFeeAppliedCents ?? 0;
    const prevId = order.motoboyExpenseTypeId ?? null;
    const prevEntry = prevId ? motoboys.find((m) => m.expenseTypeId === prevId) : undefined;
    if (motoboy && prevId === motoboy.expenseTypeId) {
      const diff = order.status === 'em_preparo' ? 0 : Math.max(0, order.deliveryFeeCents - alreadyApplied);
      if (diff === 0) return;
      if (!(await assignMotoboy(order.id, { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: alreadyApplied + diff }))) return;
      const err = await incrementMotoboyFee(motoboy.id, diff);
      setNotice(err ?? `Taxa de ${formatCents(diff)} somada para ${motoboy.expenseName}.`);
      return;
    }
    if (order.status === 'em_preparo' && alreadyApplied === 0) {
      const meta = motoboy ? { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: 0 } : null;
      if (await assignMotoboy(order.id, meta)) setNotice(motoboy ? `${motoboy.expenseName} vinculado ao pedido #${order.orderNumber}.` : `Vínculo de motoboy removido do pedido #${order.orderNumber}.`);
      return;
    }
    if (alreadyApplied > 0 && (!isAdmin || !adjustMotoboyFee)) { setNotice('Apenas administradores podem trocar o motoboy após a taxa já ter sido somada.'); return; }
    const nextFee = motoboy ? (order.status === 'em_preparo' ? 0 : Math.max(0, order.deliveryFeeCents)) : 0;
    const meta = motoboy ? { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName, feeAppliedCents: nextFee } : null;
    if (!(await assignMotoboy(order.id, meta))) return;
    if (alreadyApplied > 0 && prevEntry && adjustMotoboyFee) {
      const err = await adjustMotoboyFee(prevEntry.id, -alreadyApplied);
      if (err) { setNotice(err); return; }
    }
    if (motoboy && nextFee > 0) {
      const err = await incrementMotoboyFee(motoboy.id, nextFee);
      if (err) { setNotice(err); return; }
    }
    setNotice(motoboy ? `${motoboy.expenseName} vinculado ao pedido #${order.orderNumber}.` : `Vínculo de motoboy removido do pedido #${order.orderNumber}.`);
  };

  const handleChangeStatus = (orderId: string, nextStatus: OrderStatus) => {
    showNotice(null);
    const order = orders.find((item) => item.id === orderId);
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
    pendingPick, notice, noticeTone, handleChangeStatus, requestSelectMotoboy,
    confirmMotoboy: (motoboy: DailyExpense | null) => {
      if (!pendingPick) return;
      if (pendingPick.mode === 'assign') { void applyAssignMotoboy(pendingPick.order, motoboy); return; }
      if (motoboy) void dispatchWithMotoboy(pendingPick.order, motoboy);
    },
    cancelMotoboy: () => setPendingPick(null),
  };
}
