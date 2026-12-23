import { describe, expect, it, vi } from 'vitest';

const { getDocsMock, whereMock, orderByMock, limitMock } = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  whereMock: vi.fn((...args: unknown[]) => ({ type: 'where', args })),
  orderByMock: vi.fn((...args: unknown[]) => ({ type: 'orderBy', args })),
  limitMock: vi.fn((n: number) => ({ type: 'limit', n })),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  getDocs: getDocsMock,
  limit: limitMock,
  orderBy: orderByMock,
  query: vi.fn((...parts: unknown[]) => ({ parts })),
  where: whereMock,
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { fetchOrdersByDateRange } from './orderReportService';

describe('orderReportService', () => {
  it('consulta pedidos pelo intervalo de operationDate e mapeia os documentos', async () => {
    getDocsMock.mockResolvedValueOnce({
      docs: [
        {
          id: 'o1',
          data: () => ({
            orderNumber: '1900-01',
            operationDate: '2026-12-20',
            status: 'concluido',
            items: [{ productId: 'p1', productName: 'Esfiha', unitPriceCents: 650, quantity: 2, notes: '' }],
            customerName: 'João',
            customerPhone: '',
            address: { street: 'Rua A', number: '1', neighborhood: 'Centro', complement: '' },
            subtotalCents: 1300,
            deliveryFeeCents: 0,
            totalCents: 1300,
            paymentMethod: 'pix',
            changeForCents: null,
            changeDueCents: 0,
            notes: '',
            ownerId: 'u1',
            createdAt: '2026-12-20T19:00:00.000Z',
            updatedAt: '2026-12-20T19:00:00.000Z',
          }),
        },
      ],
    });

    const result = await fetchOrdersByDateRange('2026-12-01', '2026-12-21');

    expect(whereMock).toHaveBeenCalledWith('operationDate', '>=', '2026-12-01');
    expect(whereMock).toHaveBeenCalledWith('operationDate', '<=', '2026-12-21');
    expect(orderByMock).toHaveBeenCalledWith('operationDate', 'desc');
    expect(limitMock).toHaveBeenCalledWith(1000);
    expect(result.truncated).toBe(false);
    expect(result.orders).toHaveLength(1);
    expect(result.orders[0].orderNumber).toBe('1900-01');
  });
});
