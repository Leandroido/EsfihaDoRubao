import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  collectionMock,
  docMock,
  getDocsMock,
  queryMock,
  whereMock,
  writeBatchMock,
  invalidateCacheMock,
} = vi.hoisted(() => ({
  collectionMock: vi.fn((_db: unknown, name: string) => ({ kind: 'collection', name })),
  docMock: vi.fn((_db: unknown, col: string, id: string) => ({ kind: 'doc', path: `${col}/${id}` })),
  getDocsMock: vi.fn(),
  queryMock: vi.fn((colRef: { name: string }, ...constraints: unknown[]) => ({ colRef, constraints })),
  whereMock: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  writeBatchMock: vi.fn(),
  invalidateCacheMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: collectionMock,
  doc: docMock,
  getDocs: getDocsMock,
  query: queryMock,
  where: whereMock,
  writeBatch: writeBatchMock,
}));

vi.mock('./firebaseConfig', () => ({
  db: {},
  auth: {
    currentUser: {
      uid: 'admin-1',
      email: 'admin@esfiha.com',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [],
    },
  },
}));

vi.mock('./errorLogService', () => ({
  recordErrorLog: vi.fn(),
}));

vi.mock('./orderQueryService', () => ({
  invalidateRecentOrdersCache: () => invalidateCacheMock(),
}));

import { resetOperationalDay } from './orderResetService';

function createBatchTracker() {
  const batches: Array<{ deletes: unknown[]; commit: ReturnType<typeof vi.fn> }> = [];
  writeBatchMock.mockImplementation(() => {
    const deletes: unknown[] = [];
    const commit = vi.fn().mockResolvedValue(undefined);
    const entry = { deletes, commit };
    batches.push(entry);
    return {
      delete: vi.fn((ref: unknown) => deletes.push(ref)),
      commit,
    };
  });
  return batches;
}

describe('orderResetService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejeita data operacional inválida antes de consultar o Firestore', async () => {
    await expect(resetOperationalDay('2026/12/30')).rejects.toThrow(/Data operacional inválida/i);
    expect(getDocsMock).not.toHaveBeenCalled();
  });

  it('exclui pedidos, gastos diários e o contador da data em lote e invalida o cache', async () => {
    const batches = createBatchTracker();
    const orderDocs = [
      { ref: { path: 'orders/ord-1' } },
      { ref: { path: 'orders/ord-2' } },
    ];
    const expenseDocs = [{ ref: { path: 'dailyExpenses/exp-1' } }];

    getDocsMock
      .mockResolvedValueOnce({ size: orderDocs.length, docs: orderDocs })
      .mockResolvedValueOnce({ size: expenseDocs.length, docs: expenseDocs });

    const result = await resetOperationalDay(' 2026-12-30 ');

    expect(whereMock).toHaveBeenCalledWith('operationDate', '==', '2026-12-30');
    expect(docMock).toHaveBeenCalledWith(expect.anything(), 'dailyOrderCounters', '2026-12-30');
    expect(batches).toHaveLength(1);
    expect(batches[0].deletes).toEqual([
      { path: 'orders/ord-1' },
      { path: 'orders/ord-2' },
      { path: 'dailyExpenses/exp-1' },
      { kind: 'doc', path: 'dailyOrderCounters/2026-12-30' },
    ]);
    expect(batches[0].commit).toHaveBeenCalledTimes(1);
    expect(invalidateCacheMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      operationDate: '2026-12-30',
      deletedOrdersCount: 2,
      deletedExpensesCount: 1,
    });
  });

  it('divide exclusões acima de 450 operações em múltiplos writeBatch', async () => {
    const batches = createBatchTracker();
    const orderDocs = Array.from({ length: 460 }, (_, index) => ({
      ref: { path: `orders/ord-${index + 1}` },
    }));

    getDocsMock
      .mockResolvedValueOnce({ size: orderDocs.length, docs: orderDocs })
      .mockResolvedValueOnce({ size: 0, docs: [] });

    const result = await resetOperationalDay('2026-12-30');

    expect(batches).toHaveLength(2);
    expect(batches[0].deletes).toHaveLength(450);
    expect(batches[1].deletes).toHaveLength(11);
    expect(batches[0].commit).toHaveBeenCalledTimes(1);
    expect(batches[1].commit).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      operationDate: '2026-12-30',
      deletedOrdersCount: 460,
      deletedExpensesCount: 0,
    });
  });

  it('propaga erro estruturado via handleFirestoreError quando a exclusão falha', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const permError = Object.assign(new Error('Missing or insufficient permissions.'), {
      code: 'permission-denied',
    });

    getDocsMock
      .mockResolvedValueOnce({ size: 1, docs: [{ ref: { path: 'orders/ord-1' } }] })
      .mockResolvedValueOnce({ size: 0, docs: [] });

    writeBatchMock.mockImplementation(() => ({
      delete: vi.fn(),
      commit: vi.fn().mockRejectedValue(permError),
    }));

    await expect(resetOperationalDay('2026-12-30')).rejects.toThrow(/"errorCode":"permission-denied"/);
    expect(invalidateCacheMock).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
