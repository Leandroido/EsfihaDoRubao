import { beforeEach, describe, expect, it, vi } from 'vitest';

const { deleteDocMock, invalidateCacheMock, updateDocMock } = vi.hoisted(() => ({
  deleteDocMock: vi.fn(async () => undefined),
  invalidateCacheMock: vi.fn(),
  updateDocMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  deleteDoc: deleteDocMock,
  deleteField: vi.fn(() => 'DELETE_FIELD'),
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

import { assignOrderMotoboy, deleteOrder, markOrderReady, settleCreditOrder, updateOrderStatus } from './orderStatusService';

describe('orderStatusService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('atualiza o status do pedido online, grava/limpa completedAt e enfileira sem lançar erro quando offline', async () => {
    await updateOrderStatus('ord-1', 'concluido');
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-1' },
      { status: 'concluido', completedAt: 'SERVER_TIME', readyAt: 'SERVER_TIME', dispatchedAt: 'SERVER_TIME', deliveredAt: 'SERVER_TIME', updatedAt: 'SERVER_TIME' },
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
        readyAt: 'SERVER_TIME',
        dispatchedAt: 'SERVER_TIME',
        motoboyExpenseTypeId: 'et-motoboy-1',
        motoboyName: 'Entregador 1',
        updatedAt: 'SERVER_TIME',
      },
    );
  });

  it('preserva readyAt e dispatchedAt existentes ao concluir e grava readyAt via markOrderReady', async () => {
    await updateOrderStatus('ord-4b', 'concluido', undefined, { readyAt: 1000, dispatchedAt: 2000 });
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-4b' },
      {
        status: 'concluido',
        completedAt: 'SERVER_TIME',
        deliveredAt: 'SERVER_TIME',
        updatedAt: 'SERVER_TIME',
      },
    );

    await markOrderReady('ord-4c');
    expect(updateDocMock).toHaveBeenLastCalledWith(
      { name: 'orders', id: 'ord-4c' },
      { readyAt: 'SERVER_TIME', updatedAt: 'SERVER_TIME' },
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

  it('remove readyAt, dispatchedAt, deliveredAt via deleteField() e limpa motoboy ao desfazer saiu_para_entrega para em_preparo', async () => {
    await updateOrderStatus('ord-7', 'em_preparo', null, { status: 'saiu_para_entrega', readyAt: 1000, dispatchedAt: 2000 });
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-7' },
      {
        status: 'em_preparo',
        completedAt: null,
        readyAt: 'DELETE_FIELD',
        dispatchedAt: 'DELETE_FIELD',
        deliveredAt: 'DELETE_FIELD',
        motoboyExpenseTypeId: null,
        motoboyName: null,
        updatedAt: 'SERVER_TIME',
      },
    );

    await updateOrderStatus('ord-8', 'em_preparo', undefined, { status: 'saiu_para_entrega', readyAt: 1000, dispatchedAt: 2000 });
    expect(updateDocMock).toHaveBeenLastCalledWith(
      { name: 'orders', id: 'ord-8' },
      {
        status: 'em_preparo',
        completedAt: null,
        readyAt: 'DELETE_FIELD',
        dispatchedAt: 'DELETE_FIELD',
        deliveredAt: 'DELETE_FIELD',
        motoboyExpenseTypeId: null,
        motoboyName: null,
        updatedAt: 'SERVER_TIME',
      },
    );
  });

  it('grava readyAt ao marcar pronto, preserva ao avançar de pronto e remove readyAt via deleteField() ao desfazer pronto', async () => {
    await updateOrderStatus('ord-9', 'pronto');
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-9' },
      { status: 'pronto', readyAt: 'SERVER_TIME', updatedAt: 'SERVER_TIME' },
    );

    await updateOrderStatus('ord-9', 'saiu_para_entrega', { expenseTypeId: 'm1', name: 'Lucas' }, { status: 'pronto', readyAt: 1000 });
    expect(updateDocMock).toHaveBeenLastCalledWith(
      { name: 'orders', id: 'ord-9' },
      {
        status: 'saiu_para_entrega',
        dispatchedAt: 'SERVER_TIME',
        motoboyExpenseTypeId: 'm1',
        motoboyName: 'Lucas',
        updatedAt: 'SERVER_TIME',
      },
    );

    await updateOrderStatus('ord-9b', 'concluido', undefined, { status: 'pronto', readyAt: 1000 });
    expect(updateDocMock).toHaveBeenLastCalledWith(
      { name: 'orders', id: 'ord-9b' },
      {
        status: 'concluido',
        completedAt: 'SERVER_TIME',
        deliveredAt: 'SERVER_TIME',
        dispatchedAt: 'SERVER_TIME',
        updatedAt: 'SERVER_TIME',
      },
    );

    await updateOrderStatus('ord-9', 'em_preparo', undefined, { status: 'pronto', readyAt: 1000 });
    expect(updateDocMock).toHaveBeenLastCalledWith(
      { name: 'orders', id: 'ord-9' },
      {
        status: 'em_preparo',
        completedAt: null,
        readyAt: 'DELETE_FIELD',
        updatedAt: 'SERVER_TIME',
      },
    );
  });

  it('limpa motoboy, completedAt e timestamps via deleteField() ao reabrir pedido concluído para em_preparo', async () => {
    await updateOrderStatus('ord-10', 'em_preparo', undefined, {
      status: 'concluido',
      readyAt: 1000,
      dispatchedAt: 2000,
      deliveredAt: 3000,
    });
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-10' },
      {
        status: 'em_preparo',
        completedAt: null,
        readyAt: 'DELETE_FIELD',
        dispatchedAt: 'DELETE_FIELD',
        deliveredAt: 'DELETE_FIELD',
        motoboyExpenseTypeId: null,
        motoboyName: null,
        updatedAt: 'SERVER_TIME',
      },
    );
  });
});
