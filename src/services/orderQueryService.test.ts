import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDocsMock, onSnapshotMock } = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  onSnapshotMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  getDocs: getDocsMock,
  limit: vi.fn(),
  onSnapshot: onSnapshotMock,
  orderBy: vi.fn(),
  query: vi.fn((...args: unknown[]) => ({ args })),
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v ?? ''),
}));

import {
  findLatestOrderByPhone,
  invalidateRecentOrdersCache,
  subscribeOrdersByDate,
} from './orderQueryService';

describe('orderQueryService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateRecentOrdersCache();
  });

  it('assina pedidos da data ordenados do mais recente para o mais antigo e propaga erros', () => {
    const unsubscribeMock = vi.fn();
    onSnapshotMock.mockImplementationOnce(
      (
        _q: unknown,
        onNext: (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => void,
        onErr: (err: Error) => void,
      ) => {
        onNext({
          docs: [
            { id: 'old', data: () => ({ orderNumber: '1000-01', createdAt: '2026-12-20T18:00:00.000Z', status: 'em_preparo', items: [], address: { street: '', number: '', neighborhood: '', complement: '' }, paymentMethod: 'pix' }) },
            { id: 'new', data: () => ({ orderNumber: '1001-01', createdAt: '2026-12-20T19:00:00.000Z', status: 'em_preparo', items: [], address: { street: '', number: '', neighborhood: '', complement: '' }, paymentMethod: 'pix' }) },
          ],
        });
        onErr(new Error('permission-denied'));
        return unsubscribeMock;
      },
    );

    const onData = vi.fn();
    const onError = vi.fn();
    const unsub = subscribeOrdersByDate('u1', '2026-12-20', onData, onError);

    expect(unsub).toBe(unsubscribeMock);
    expect(onData).toHaveBeenCalledTimes(1);
    expect(onData.mock.calls[0][0].map((o: { id: string }) => o.id)).toEqual(['new', 'old']);
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
  });

  it('ignora telefone curto e reutiliza cache de pedidos recentes até invalidar', async () => {
    expect(await findLatestOrderByPhone('12345')).toBeNull();
    expect(getDocsMock).not.toHaveBeenCalled();

    getDocsMock.mockResolvedValue({
      docs: [
        {
          id: 'ord-1',
          data: () => ({
            operationDate: '2026-12-20',
            orderNumber: '1900-01',
            status: 'concluido',
            customerName: 'Maria',
            customerPhone: '(11) 99999-1111',
            items: [],
            address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
            paymentMethod: 'pix',
            createdAt: '2026-12-20T19:00:00.000Z',
            updatedAt: '2026-12-20T19:00:00.000Z',
          }),
        },
      ],
    });

    const first = await findLatestOrderByPhone('11999991111');
    const second = await findLatestOrderByPhone('11 99999-1111');
    expect(first?.customerName).toBe('Maria');
    expect(second?.id).toBe('ord-1');
    expect(getDocsMock).toHaveBeenCalledTimes(1);

    invalidateRecentOrdersCache();
    await findLatestOrderByPhone('11999991111');
    expect(getDocsMock).toHaveBeenCalledTimes(2);
  });
});
