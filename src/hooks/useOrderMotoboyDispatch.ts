import { useState } from 'react';
import type { OrderMotoboyMeta } from '@/src/services/orderService';
import type { DailyExpense } from '@/src/types/expense';
import type { Order, OrderStatus } from '@/src/types/order';
import { resolveMotoboySelection } from '@/src/utils/expenseMath';

export interface PendingMotoboyPick { order: Order; options: DailyExpense[]; mode: 'dispatch' | 'assign'; }

interface UseOrderMotoboyDispatchParams {
  orders: readonly Order[];
  motoboys: readonly DailyExpense[];
  isAdmin?: boolean;
  changeStatus: (orderId: string, nextStatus: OrderStatus, motoboyMeta?: OrderMotoboyMeta | null) => Promise<boolean>;
  assignMotoboy?: (orderId: string, motoboyMeta: OrderMotoboyMeta | null) => Promise<boolean>;
}

/** Coordena seleção e vínculo de motoboy nos pedidos de entrega sem alterar os gastos do dia. */
export function useOrderMotoboyDispatch({
  orders, motoboys, isAdmin = false, changeStatus, assignMotoboy,
}: UseOrderMotoboyDispatchParams) {
  const [pendingPick, setPendingPick] = useState<PendingMotoboyPick | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'info' | 'warning'>('info');
  const showNotice = (msg: string | null, tone: 'info' | 'warning' = 'info') => { setNotice(msg); setNoticeTone(tone); };

  const dispatchWithMotoboy = async (order: Order, motoboy: DailyExpense, prefix = '') => {
    setPendingPick(null);
    const meta: OrderMotoboyMeta = { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName };
    if (!(await changeStatus(order.id, 'saiu_para_entrega', meta))) return;
    showNotice(`${prefix}Pedido #${order.orderNumber} saiu com ${motoboy.expenseName}.`);
  };

  const applyAssignMotoboy = async (order: Order, motoboy: DailyExpense | null) => {
    setPendingPick(null);
    if (!assignMotoboy) return;
    const meta: OrderMotoboyMeta | null = motoboy
      ? { expenseTypeId: motoboy.expenseTypeId, name: motoboy.expenseName }
      : null;
    const ok = await assignMotoboy(order.id, meta);
    if (!ok) return;
    showNotice(
      motoboy
        ? `${motoboy.expenseName} vinculado ao pedido #${order.orderNumber}.`
        : `Vínculo de motoboy removido do pedido #${order.orderNumber}.`,
    );
  };

  const handleChangeStatus = (orderId: string, nextStatus: OrderStatus) => {
    showNotice(null);
    const order = orders.find((item) => item.id === orderId);
    if (order && nextStatus === 'cancelado') {
      const hasMotoboy = Boolean(order.motoboyExpenseTypeId || order.motoboyName);
      void changeStatus(order.id, 'cancelado', hasMotoboy ? null : undefined);
      return;
    }
    if (order && nextStatus === 'em_preparo' && order.status === 'saiu_para_entrega') {
      const hasMotoboy = Boolean(order.motoboyExpenseTypeId || order.motoboyName);
      void changeStatus(order.id, 'em_preparo', hasMotoboy ? null : undefined).then((ok) => {
        if (ok) showNotice(`Pedido #${order.orderNumber} voltou para em preparo${hasMotoboy ? ' e motoboy removido' : ''}.`);
      });
      return;
    }
    const isDeliveryAwaitingDispatch =
      Boolean(order) && (order?.status === 'em_preparo' || order?.status === 'pronto') && order.fulfillmentType !== 'retirada';
    const redirected = isDeliveryAwaitingDispatch && nextStatus === 'concluido';
    const effectiveStatus: OrderStatus = redirected ? 'saiu_para_entrega' : nextStatus;
    if (!order || !isDeliveryAwaitingDispatch || effectiveStatus !== 'saiu_para_entrega') {
      void changeStatus(orderId, effectiveStatus);
      return;
    }
    if (motoboys.length === 0) {
      showNotice(
        isAdmin
          ? 'Insira o motoboy em Abrir o Serviço antes de marcar o pedido como saiu para entrega.'
          : 'Nenhum motoboy cadastrado para hoje. Peça ao administrador para inserir o motoboy antes de sair para entrega.',
        'warning',
      );
      return;
    }
    const preselected = order.motoboyExpenseTypeId ? motoboys.find((m) => m.expenseTypeId === order.motoboyExpenseTypeId) : undefined;
    if (preselected) {
      void dispatchWithMotoboy(order, preselected, redirected ? 'Antes de concluir: ' : '');
      return;
    }
    const res = resolveMotoboySelection(motoboys);
    if (res.mode === 'auto') void dispatchWithMotoboy(order, res.motoboy, redirected ? 'Antes de concluir: ' : '');
    else if (res.mode === 'pick') setPendingPick({ order, options: res.options, mode: 'dispatch' });
  };

  const requestSelectMotoboy = (order: Order) => {
    showNotice(null);
    if (order.fulfillmentType === 'retirada' || order.status === 'cancelado') return;
    if (motoboys.length === 0) {
      showNotice(
        isAdmin
          ? 'Insira o motoboy em Abrir o Serviço para selecionar.'
          : 'Nenhum motoboy cadastrado para hoje. Peça ao administrador para inserir o motoboy.',
        'warning',
      );
      return;
    }
    setPendingPick({ order, options: [...motoboys], mode: 'assign' });
  };

  return {
    pendingPick, notice, noticeTone, handleChangeStatus, requestSelectMotoboy,
    confirmMotoboy: (m: DailyExpense | null) => {
      if (!pendingPick) return;
      if (pendingPick.mode === 'assign') void applyAssignMotoboy(pendingPick.order, m);
      else if (m) void dispatchWithMotoboy(pendingPick.order, m);
    },
    cancelMotoboy: () => setPendingPick(null),
  };
}
