import { describe, expect, it, vi } from 'vitest';

const { getDocsMock, runTransactionMock, txGetMock, txUpdateMock } = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  runTransactionMock: vi.fn(),
  txGetMock: vi.fn(),
  txUpdateMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDocs: getDocsMock,
  limit: vi.fn(),
  query: vi.fn(),
  runTransaction: runTransactionMock,
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({ db: {} }));

import { resolveEditedMotoboyReconciliation, updateOrderWithMotoboyReconcile } from './orderUpdateReconcile';

describe('orderUpdateReconcile', () => {
  it('zera motoboy e calcula estorno total ao alterar pedido reaberto para retirada', () => {
    const res = resolveEditedMotoboyReconciliation(
      {
        id: 'o1',
        orderNumber: '001',
        operationDate: '2026-12-28',
        ownerId: 'u1',
        createdAt: '',
        motoboyExpenseTypeId: 'm1',
        motoboyName: 'João',
        motoboyFeeAppliedCents: 700,
      },
      'retirada',
      0,
    );
    expect(res).toEqual({
      patch: { motoboyExpenseTypeId: null, motoboyName: null, motoboyFeeAppliedCents: 0 },
      motoboyExpenseTypeId: 'm1',
      feeDeltaCents: -700,
    });
  });

  it('ajusta taxa aplicada e calcula estorno parcial quando nova taxa de entrega é menor', () => {
    const res = resolveEditedMotoboyReconciliation(
      {
        id: 'o1',
        orderNumber: '001',
        operationDate: '2026-12-28',
        ownerId: 'u1',
        createdAt: '',
        motoboyExpenseTypeId: 'm1',
        motoboyFeeAppliedCents: 800,
      },
      'delivery',
      500,
    );
    expect(res).toEqual({
      patch: { motoboyFeeAppliedCents: 500 },
      motoboyExpenseTypeId: 'm1',
      feeDeltaCents: -300,
    });
  });

  it('executa transação atualizando pedido e estornando gasto do motoboy', async () => {
    getDocsMock.mockResolvedValueOnce({ docs: [{ id: 'exp-1' }] });
    txGetMock.mockResolvedValueOnce({ exists: () => true, data: () => ({ amountCents: 1500 }) });
    runTransactionMock.mockImplementationOnce(async (_db: unknown, cb: (tx: unknown) => Promise<void>) => {
      await cb({ get: txGetMock, update: txUpdateMock });
    });

    await updateOrderWithMotoboyReconcile('o1', { status: 'em_preparo' }, '2026-12-28', 'm1', -300);

    expect(txUpdateMock).toHaveBeenCalledWith({ col: 'orders', id: 'o1' }, { status: 'em_preparo' });
    expect(txUpdateMock).toHaveBeenCalledWith(
      { col: 'dailyExpenses', id: 'exp-1' },
      { amountCents: 1200, updatedAt: 'SERVER_TIME' },
    );
  });
});
