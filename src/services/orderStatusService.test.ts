import { beforeEach, describe, expect, it, vi } from 'vitest';

const { deleteDocMock, invalidateCacheMock, updateDocMock } = vi.hoisted(() => ({
  deleteDocMock: vi.fn(async () => undefined),
  invalidateCacheMock: vi.fn(),
  updateDocMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  deleteDoc: deleteDocMock,
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ name, id })),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  updateDoc: updateDocMock,
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
}));

vi.mock('./orderQueryService', () => ({
  invalidateRecentOrdersCache: invalidateCacheMock,
}));

import { assignOrderMotoboy, deleteOrder, settleCreditOrder, updateOrderStatus } from './orderStatusService';

describe('orderStatusService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('atualiza o status do pedido online, grava/limpa completedAt e enfileira sem lançar erro quando offline', async () => {
    await updateOrderStatus('ord-1', 'concluido');
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-1' },
      { status: 'concluido', completedAt: 'SERVER_TIME', updatedAt: 'SERVER_TIME' },
    );

    await updateOrderStatus('ord-1', 'em_preparo');
    expect(updateDocMock).toHaveBeenLastCalledWith(
      { name: 'orders', id: 'ord-1' },
      { status: 'em_preparo', completedAt: null, updatedAt: 'SERVER_TIME' },
    );

    const onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    updateDocMock.mockRejectedValueOnce(new Error('offline-deferred'));
    try {
      await expect(updateOrderStatus('ord-1', 'cancelado')).resolves.toBeUndefined();
    } finally {
      onlineSpy.mockRestore();
    }
  });

  it('exclui o pedido e invalida o cache de pedidos recentes', async () => {
    await deleteOrder('ord-2');
    expect(deleteDocMock).toHaveBeenCalledWith({ name: 'orders', id: 'ord-2' });
    expect(invalidateCacheMock).toHaveBeenCalledTimes(1);
  });

  it('dá baixa em venda a prazo e propaga erro estruturado em falha do Firestore', async () => {
    await settleCreditOrder('ord-3', 'pix');
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-3' },
      {
        creditPaid: true,
        creditPaidAt: 'SERVER_TIME',
        creditSettledMethod: 'pix',
        updatedAt: 'SERVER_TIME',
      },
    );
    expect(invalidateCacheMock).toHaveBeenCalledTimes(1);

    updateDocMock.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(settleCreditOrder('ord-3', 'dinheiro')).rejects.toThrow(/permission-denied/);
  });

  it('sanitiza os metadados do motoboy ao atualizar para saiu_para_entrega', async () => {
    await updateOrderStatus('ord-4', 'saiu_para_entrega', {
      expenseTypeId: ' et-motoboy-1 ',
      name: ' Entregador 1 ',
    });
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-4' },
      {
        status: 'saiu_para_entrega',
        motoboyExpenseTypeId: 'et-motoboy-1',
        motoboyName: 'Entregador 1',
        updatedAt: 'SERVER_TIME',
      },
    );
  });

  it('vincula ou remove o motoboy sem alterar o status do pedido', async () => {
    await assignOrderMotoboy('ord-5', {
      expenseTypeId: ' et-m2 ',
      name: ' Pedro ',
    });
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-5' },
      {
        motoboyExpenseTypeId: 'et-m2',
        motoboyName: 'Pedro',
        updatedAt: 'SERVER_TIME',
      },
    );

    await assignOrderMotoboy('ord-5', null);
    expect(updateDocMock).toHaveBeenLastCalledWith(
      { name: 'orders', id: 'ord-5' },
      {
        motoboyExpenseTypeId: null,
        motoboyName: null,
        updatedAt: 'SERVER_TIME',
      },
    );
  });

  it('limpa os metadados do motoboy ao cancelar pedido com motoboyMeta null', async () => {
    await updateOrderStatus('ord-6', 'cancelado', null);
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-6' },
      {
        status: 'cancelado',
        motoboyExpenseTypeId: null,
        motoboyName: null,
        updatedAt: 'SERVER_TIME',
      },
    );
  });

  it('limpa completedAt e metadados do motoboy ao desfazer saiu_para_entrega para em_preparo', async () => {
    await updateOrderStatus('ord-7', 'em_preparo', null);
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-7' },
      {
        status: 'em_preparo',
        completedAt: null,
        motoboyExpenseTypeId: null,
        motoboyName: null,
        updatedAt: 'SERVER_TIME',
      },
    );
  });
});
