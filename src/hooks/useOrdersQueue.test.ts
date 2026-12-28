import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Order } from '@/src/types/order';

const SAMPLE_ORDERS: Order[] = [
  {
    id: 'o1', orderNumber: '1900-01', operationDate: '2026-12-21', status: 'em_preparo', fulfillmentType: 'delivery',
    items: [], customerName: 'A', customerPhone: '',
    address: { street: 'R1', number: '1', neighborhood: 'Centro', complement: '' },
    subtotalCents: 1000, deliveryFeeCents: 500, totalCents: 1500, paymentMethod: 'pix',
    changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'u1', createdAt: '2026-12-21T20:00:00Z', updatedAt: '',
  },
  {
    id: 'o2', orderNumber: '1905-02', operationDate: '2026-12-21', status: 'cancelado', fulfillmentType: 'delivery',
    items: [], customerName: 'B', customerPhone: '',
    address: { street: 'R2', number: '2', neighborhood: 'Centro', complement: '' },
    subtotalCents: 2000, deliveryFeeCents: 500, totalCents: 2500, paymentMethod: 'pix',
    changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'u1', createdAt: '2026-12-21T20:05:00Z', updatedAt: '',
  },
];

const { deleteOrderMock } = vi.hoisted(() => ({
  deleteOrderMock: vi.fn(async () => undefined),
}));

vi.mock('@/src/services/orderService', () => ({
  subscribeOrdersByDate: vi.fn((_owner: string, _date: string, onData: (orders: Order[]) => void) => {
    onData(SAMPLE_ORDERS);
    return vi.fn();
  }),
  updateOrderStatus: vi.fn(async () => undefined),
  deleteOrder: deleteOrderMock,
}));

import { useOrdersQueue } from './useOrdersQueue';

describe('useOrdersQueue', () => {
  it('filtra pedidos por status e exclui cancelados do total diário', () => {
    const { result } = renderHook(() => useOrdersQueue('u1'));
    expect(result.current.orders).toHaveLength(2);
    expect(result.current.totalOrdersCount).toBe(1);
    expect(result.current.completedOrdersCount).toBe(0);
    expect(result.current.completedTotalCents).toBe(0);
    expect(result.current.dailyTotalCents).toBe(1500);
    act(() => {
      result.current.setStatusFilter('em_preparo');
    });
    expect(result.current.filteredOrders).toHaveLength(1);
    expect(result.current.filteredOrders[0].id).toBe('o1');
  });

  it('remove pedido chamando deleteOrder', async () => {
    const { result } = renderHook(() => useOrdersQueue('u1'));
    let ok = false;
    await act(async () => {
      ok = await result.current.removeOrder('o1');
    });
    expect(ok).toBe(true);
    expect(deleteOrderMock).toHaveBeenCalledWith('o1');
  });

  it('calcula vendas sem taxas (Total - Taxas) considerando descontos e ignorando cancelados', async () => {
    const { subscribeOrdersByDate } = await import('@/src/services/orderService');
    vi.mocked(subscribeOrdersByDate).mockImplementationOnce((_o, _d, onData) => {
      onData([
        { ...SAMPLE_ORDERS[0], subtotalCents: 3000, deliveryFeeCents: 500, discountCents: 400, totalCents: 3100 },
        { ...SAMPLE_ORDERS[1], status: 'cancelado', subtotalCents: 2000, deliveryFeeCents: 500, discountCents: 300, totalCents: 2200 },
      ]);
      return vi.fn();
    });
    const { result } = renderHook(() => useOrdersQueue('u1'));
    expect(result.current.dailySalesWithoutFeesCents).toBe(2600);
    expect(result.current.dailyFeesTotalCents).toBe(500);
    expect(result.current.dailyTotalCents).toBe(3100);
    expect(result.current.dailySalesWithoutFeesCents + result.current.dailyFeesTotalCents).toBe(result.current.dailyTotalCents);
  });
});
