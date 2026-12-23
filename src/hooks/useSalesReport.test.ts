import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));

vi.mock('@/src/services/orderReportService', () => ({
  fetchOrdersByDateRange: fetchMock,
}));

import { useSalesReport } from './useSalesReport';

const PRODUCTS: Product[] = [
  {
    id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, costCents: 250,
    ingredients: [{ ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 5, totalCostCents: 250 }],
    active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
  },
];

const ORDER: Order = {
  id: 'o1', orderNumber: '1900-01', operationDate: '2026-12-20', status: 'concluido', fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: '' }],
  customerName: 'Ana', customerPhone: '', address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
  subtotalCents: 1300, deliveryFeeCents: 500, totalCents: 1800, paymentMethod: 'pix', changeForCents: null, changeDueCents: 0,
  notes: '', ownerId: 'u1', createdAt: '2026-12-20T19:00:00.000Z', updatedAt: '2026-12-20T19:00:00.000Z',
};

describe('useSalesReport', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ orders: [ORDER], truncated: false });
  });

  it('carrega o período inicial, valida datas invertidas e gera relatório por período', async () => {
    const { result } = renderHook(() => useSalesReport('u1', PRODUCTS));

    await waitFor(() => expect(result.current.report.totalRevenueCents).toBe(1800));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.report.totalProfitCents).toBe(800);

    await act(async () => {
      await result.current.generateReport('2026-12-25', '2026-12-20');
    });
    expect(result.current.error).toMatch(/data inicial/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.generateReport('2026-12-01', '2026-12-21');
    });
    expect(fetchMock).toHaveBeenLastCalledWith('2026-12-01', '2026-12-21');
    expect(result.current.error).toBeNull();
  });
});
