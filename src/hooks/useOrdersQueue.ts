import { useEffect, useMemo, useState } from 'react';
import {
  assignOrderMotoboy, deleteOrder, subscribeOrdersByDate, updateOrderStatus, type OrderMotoboyMeta,
} from '@/src/services/orderService';
import type { Order, OrderStatus } from '@/src/types/order';
import { getLocalDateIso } from '@/src/utils/date';
import { getOrderWaitTimeInfo } from '@/src/utils/orderTime';

export type OrderStatusFilter = 'todos' | OrderStatus;

/** Gerencia a fila de pedidos do dia com sincronização da data do turno, filtro por status e atualização operacional. */
export function useOrdersQueue(ownerId: string | undefined, activeOperationDate?: string | null) {
  const [selectedDate, setSelectedDate] = useState<string>(() => activeOperationDate || getLocalDateIso());
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('todos');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (activeOperationDate) setSelectedDate(activeOperationDate);
  }, [activeOperationDate]);

  useEffect(() => {
    if (!ownerId) { setOrders([]); setLoading(false); return; }
    setLoading(true); setError(null);
    return subscribeOrdersByDate(
      ownerId, selectedDate,
      (data) => { setOrders(data); setLoading(false); },
      () => { setError('Erro ao carregar pedidos do dia.'); setLoading(false); },
    );
  }, [ownerId, selectedDate]);

  const filteredOrders = useMemo(
    () => (statusFilter === 'todos' ? orders : orders.filter((order) => order.status === statusFilter)),
    [orders, statusFilter],
  );
  const activeOrders = useMemo(() => orders.filter((o) => o.status !== 'cancelado'), [orders]);
  const hasInProgress = useMemo(() => activeOrders.some((o) => o.status !== 'concluido'), [activeOrders]);
  useEffect(() => {
    if (!hasInProgress) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [hasInProgress]);
  const urgencyCounts = useMemo(() => {
    let green = 0; let yellow = 0; let red = 0;
    for (const o of activeOrders) {
      if (o.status === 'concluido') continue;
      const u = getOrderWaitTimeInfo(o.createdAt, o.status, o.completedAt ?? o.updatedAt, nowMs)?.urgency;
      if (u === 'green') green += 1; else if (u === 'yellow') yellow += 1; else if (u === 'red') red += 1;
    }
    return { green, yellow, red };
  }, [activeOrders, nowMs]);
  const completedOrdersCount = useMemo(() => orders.filter((o) => o.status === 'concluido').length, [orders]);
  const openOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'em_preparo' || o.status === 'pronto' || o.status === 'saiu_para_entrega').length,
    [orders],
  );
  const completedTotalCents = useMemo(
    () => activeOrders.filter((o) => o.status === 'concluido').reduce((acc, o) => acc + o.totalCents, 0),
    [activeOrders],
  );
  const totalOrdersCount = activeOrders.length;
  const dailyTotalCents = useMemo(() => activeOrders.reduce((acc, o) => acc + o.totalCents, 0), [activeOrders]);
  const dailyDeliveryOrders = useMemo(
    () => activeOrders
      .filter((o) => o.fulfillmentType !== 'retirada' || o.deliveryFeeCents > 0)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [activeOrders],
  );
  const dailyFeesTotalCents = useMemo(
    () => dailyDeliveryOrders.reduce((acc, o) => acc + o.deliveryFeeCents, 0),
    [dailyDeliveryOrders],
  );
  const dailySalesWithoutFeesCents = dailyTotalCents - dailyFeesTotalCents;

  const changeStatus = async (orderId: string, nextStatus: OrderStatus, motoboyMeta?: OrderMotoboyMeta | null): Promise<boolean> => {
    setError(null);
    const existing = orders.find((o) => o.id === orderId);
    try {
      await updateOrderStatus(orderId, nextStatus, motoboyMeta, existing);
      return true;
    } catch {
      setError('Não foi possível atualizar o status do pedido.');
      return false;
    }
  };

  const assignMotoboy = async (orderId: string, motoboyMeta: OrderMotoboyMeta | null): Promise<boolean> => {
    setError(null);
    try {
      await assignOrderMotoboy(orderId, motoboyMeta);
      return true;
    } catch {
      setError('Não foi possível vincular o motoboy ao pedido.');
      return false;
    }
  };

  const removeOrder = async (orderId: string): Promise<boolean> => {
    setError(null);
    try {
      await deleteOrder(orderId);
      return true;
    } catch {
      setError('Não foi possível excluir o pedido.');
      return false;
    }
  };

  return {
    selectedDate, setSelectedDate, statusFilter, setStatusFilter, orders, filteredOrders,
    openOrdersCount, completedOrdersCount, completedTotalCents, totalOrdersCount, urgencyCounts, nowMs,
    dailyTotalCents, dailySalesWithoutFeesCents, dailyFeesTotalCents, dailyDeliveryOrders,
    loading, error, changeStatus, assignMotoboy, removeOrder,
  };
}
