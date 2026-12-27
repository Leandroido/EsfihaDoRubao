import { useEffect, useMemo, useState } from 'react';
import { deleteOrder, subscribeOrdersByDate, updateOrderStatus } from '@/src/services/orderService';
import type { Order, OrderStatus } from '@/src/types/order';
import { getLocalDateIso } from '@/src/utils/date';

export type OrderStatusFilter = 'todos' | OrderStatus;

/**
 * Gerencia a fila de pedidos do dia com filtro por status e atualização operacional.
 */
export function useOrdersQueue(ownerId: string | undefined) {
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateIso());
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('todos');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId) {
      setOrders([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const unsubscribe = subscribeOrdersByDate(
      ownerId,
      selectedDate,
      (data) => {
        setOrders(data);
        setLoading(false);
      },
      () => {
        setError('Erro ao carregar pedidos do dia.');
        setLoading(false);
      },
    );
    return unsubscribe;
  }, [ownerId, selectedDate]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'todos') return orders;
    return orders.filter((order) => order.status === statusFilter);
  }, [orders, statusFilter]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'cancelado'),
    [orders],
  );

  const dailyTotalCents = useMemo(
    () => activeOrders.reduce((acc, o) => acc + o.totalCents, 0),
    [activeOrders],
  );

  const dailyItemsTotalCents = useMemo(
    () => activeOrders.reduce((acc, o) => acc + o.subtotalCents, 0),
    [activeOrders],
  );

  const dailyDeliveryOrders = useMemo(
    () =>
      activeOrders
        .filter((o) => o.fulfillmentType !== 'retirada')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [activeOrders],
  );

  const dailyFeesTotalCents = useMemo(
    () => dailyDeliveryOrders.reduce((acc, o) => acc + o.deliveryFeeCents, 0),
    [dailyDeliveryOrders],
  );

  const changeStatus = async (orderId: string, nextStatus: OrderStatus): Promise<boolean> => {
    setError(null);
    try {
      await updateOrderStatus(orderId, nextStatus);
      return true;
    } catch {
      setError('Não foi possível atualizar o status do pedido.');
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
    selectedDate,
    setSelectedDate,
    statusFilter,
    setStatusFilter,
    orders,
    filteredOrders,
    dailyTotalCents,
    dailyItemsTotalCents,
    dailyFeesTotalCents,
    dailyDeliveryOrders,
    loading,
    error,
    changeStatus,
    removeOrder,
  };
}
