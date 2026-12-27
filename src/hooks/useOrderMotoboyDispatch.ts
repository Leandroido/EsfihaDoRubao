import { useState } from 'react';
import type { OrderMotoboyMeta } from '@/src/services/orderService';
import type { DailyExpense } from '@/src/types/expense';
import type { Order, OrderStatus } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { resolveMotoboySelection } from '@/src/utils/expenseMath';

export interface PendingMotoboyPick {
  order: Order;
  options: DailyExpense[];
}

interface UseOrderMotoboyDispatchParams {
  orders: readonly Order[];
  motoboys: readonly DailyExpense[];
  changeStatus: (orderId: string, nextStatus: OrderStatus, motoboyMeta?: OrderMotoboyMeta) => Promise<boolean>;
  incrementMotoboyFee: (entryId: string, deliveryFeeCents: number) => Promise<string | null>;
}

/**
 * Coordena a seleção automática ou manual de motoboy ao mudar um pedido para "saiu_para_entrega"
 * (acessível a qualquer usuário autorizado), usando apenas motoboys lançados nos gastos do dia.
 */
export function useOrderMotoboyDispatch({
  orders, motoboys, changeStatus, incrementMotoboyFee,
}: UseOrderMotoboyDispatchParams) {
  const [pendingPick, setPendingPick] = useState<PendingMotoboyPick | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dispatchWithMotoboy = async (order: Order, motoboy: DailyExpense | null) => {
    setPendingPick(null);
    if (!motoboy) {
      await changeStatus(order.id, 'saiu_para_entrega');
      return;
    }

    const alreadyApplied = order.motoboyFeeAppliedCents ?? 0;
    const feeToAdd = Math.max(0, order.deliveryFeeCents - alreadyApplied);
    const ok = await changeStatus(order.id, 'saiu_para_entrega', {
      expenseTypeId: motoboy.expenseTypeId,
      name: motoboy.expenseName,
      feeAppliedCents: alreadyApplied + feeToAdd,
    });
    if (!ok) return;

    const expenseError = await incrementMotoboyFee(motoboy.id, feeToAdd);
    if (expenseError) {
      setNotice(expenseError);
      return;
    }
    const feeNote = feeToAdd > 0 ? ` (+ ${formatCents(feeToAdd)} nos gastos)` : '';
    setNotice(`Pedido #${order.orderNumber} saiu com ${motoboy.expenseName}${feeNote}.`);
  };

  const handleChangeStatus = (orderId: string, nextStatus: OrderStatus) => {
    setNotice(null);
    const order = orders.find((item) => item.id === orderId);
    const shouldResolveMotoboy = Boolean(order)
      && nextStatus === 'saiu_para_entrega'
      && order?.status === 'em_preparo'
      && order.fulfillmentType !== 'retirada';

    if (!shouldResolveMotoboy || !order) {
      void changeStatus(orderId, nextStatus);
      return;
    }

    const resolution = resolveMotoboySelection(motoboys);
    if (resolution.mode === 'auto') {
      void dispatchWithMotoboy(order, resolution.motoboy);
      return;
    }
    if (resolution.mode === 'pick') {
      setPendingPick({ order, options: resolution.options });
      return;
    }
    void changeStatus(orderId, nextStatus);
  };

  return {
    pendingPick,
    notice,
    handleChangeStatus,
    confirmMotoboy: (motoboy: DailyExpense | null) => {
      if (pendingPick) void dispatchWithMotoboy(pendingPick.order, motoboy);
    },
    cancelMotoboy: () => setPendingPick(null),
  };
}
