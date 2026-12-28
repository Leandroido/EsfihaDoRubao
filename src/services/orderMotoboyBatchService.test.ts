import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  batchCommitMock,
  batchDeleteMock,
  batchUpdateMock,
  runTransactionMock,
  txDeleteMock,
  txGetMock,
  txUpdateMock,
} = vi.hoisted(() => ({
  batchCommitMock: vi.fn(async () => undefined),
  batchDeleteMock: vi.fn(),
  batchUpdateMock: vi.fn(),
  runTransactionMock: vi.fn(),
  txDeleteMock: vi.fn(),
  txGetMock: vi.fn(),
  txUpdateMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  increment: vi.fn((v: number) => ({ __increment: v })),
  runTransaction: runTransactionMock,
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  writeBatch: vi.fn(() => ({
    update: batchUpdateMock,
    delete: batchDeleteMock,
    commit: batchCommitMock,
  })),
}));

vi.mock('./firebaseConfig', () => ({ db: {} }));

import {
  syncOrderAssignWithMotoboy,
  syncOrderDeleteWithMotoboy,
  syncOrderStatusWithMotoboy,
} from './orderMotoboyBatchService';

describe('orderMotoboyBatchService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runTransactionMock.mockImplementation(async (_db: unknown, cb: (tx: unknown) => Promise<void>) => {
      await cb({ get: txGetMock, update: txUpdateMock, delete: txDeleteMock });
    });
  });

  it('atualiza status do pedido e soma taxa do motoboy na mesma transação', async () => {
    txGetMock.mockResolvedValueOnce({ exists: () => true, data: () => ({ amountCents: 1000 }) });

    await syncOrderStatusWithMotoboy(
      'ord-1',
      'saiu_para_entrega',
      { expenseTypeId: 'm1', name: 'João', feeAppliedCents: 700 },
      [{ entryId: 'exp-1', deltaCents: 700 }],
    );

    expect(txUpdateMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-1' },
      expect.objectContaining({ status: 'saiu_para_entrega', motoboyExpenseTypeId: 'm1', motoboyFeeAppliedCents: 700 }),
    );
    expect(txUpdateMock).toHaveBeenCalledWith(
      { col: 'dailyExpenses', id: 'exp-1' },
      { amountCents: 1700, updatedAt: 'SERVER_TIME' },
    );
  });

  it('troca motoboy transferindo saldo entre dois lançamentos e exclui pedido com estorno sem negativar', async () => {
    txGetMock
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ amountCents: 1200 }) })
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ amountCents: 500 }) });

    await syncOrderAssignWithMotoboy(
      'ord-2',
      { expenseTypeId: 'm2', name: 'Pedro', feeAppliedCents: 700 },
      [{ entryId: 'exp-1', deltaCents: -700 }, { entryId: 'exp-2', deltaCents: 700 }],
    );
    expect(txUpdateMock).toHaveBeenCalledWith({ col: 'dailyExpenses', id: 'exp-1' }, { amountCents: 500, updatedAt: 'SERVER_TIME' });
    expect(txUpdateMock).toHaveBeenCalledWith({ col: 'dailyExpenses', id: 'exp-2' }, { amountCents: 1200, updatedAt: 'SERVER_TIME' });

    txGetMock.mockResolvedValueOnce({ exists: () => true, data: () => ({ amountCents: 300 }) });
    await syncOrderDeleteWithMotoboy('ord-2', [{ entryId: 'exp-2', deltaCents: -700 }]);
    expect(txDeleteMock).toHaveBeenCalledWith({ col: 'orders', id: 'ord-2' });
    expect(txUpdateMock).toHaveBeenCalledWith({ col: 'dailyExpenses', id: 'exp-2' }, { amountCents: 0, updatedAt: 'SERVER_TIME' });
  });

  it('usa writeBatch quando o cliente está offline', async () => {
    const onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      await syncOrderStatusWithMotoboy(
        'ord-off',
        'saiu_para_entrega',
        { expenseTypeId: 'm1', name: 'João', feeAppliedCents: 500 },
        [{ entryId: 'exp-1', deltaCents: 500 }],
      );
      expect(batchUpdateMock).toHaveBeenCalledTimes(2);
      expect(batchCommitMock).toHaveBeenCalledTimes(1);
    } finally {
      onlineSpy.mockRestore();
    }
  });
});
