import { describe, expect, it, vi } from 'vitest';

const { getDocsMock, whereMock, orderByMock, limitMock, startAfterMock } = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  whereMock: vi.fn((...args: unknown[]) => ({ type: 'where', args })),
  orderByMock: vi.fn((...args: unknown[]) => ({ type: 'orderBy', args })),
  limitMock: vi.fn((n: number) => ({ type: 'limit', n })),
  startAfterMock: vi.fn((cursor: unknown) => ({ type: 'startAfter', cursor })),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  documentId: vi.fn(() => '__name__'),
  getDocs: getDocsMock,
  limit: limitMock,
  orderBy: orderByMock,
  query: vi.fn((...parts: unknown[]) => ({ parts })),
  startAfter: startAfterMock,
  where: whereMock,
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { fetchOrdersByDateRange } from './orderReportService';

describe('orderReportService', () => {
  it('consulta todos os pedidos do intervalo paginando por cursor sem truncar em 1.000', async () => {
    const baseData = (num: string) => ({
      orderNumber: num,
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
    });

    const firstPage = Array.from({ length: 500 }, (_, idx) => ({
      id: `o-${idx}`,
      data: () => baseData(`1900-${idx}`),
    }));
    getDocsMock
      .mockResolvedValueOnce({ docs: firstPage })
      .mockResolvedValueOnce({ docs: [{ id: 'o-500', data: () => baseData('1900-500') }] });

    const result = await fetchOrdersByDateRange('2026-12-01', '2026-12-21');

    expect(whereMock).toHaveBeenCalledWith('operationDate', '>=', '2026-12-01');
    expect(whereMock).toHaveBeenCalledWith('operationDate', '<=', '2026-12-21');
    expect(orderByMock).toHaveBeenCalledWith('operationDate', 'desc');
    expect(limitMock).toHaveBeenCalledWith(500);
    expect(startAfterMock).toHaveBeenCalled();
    expect(result.truncated).toBe(false);
    expect(result.orders).toHaveLength(501);
    expect(result.orders[0].orderNumber).toBe('1900-0');
  });
});
