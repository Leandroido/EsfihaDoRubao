import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  deleteDocMock,
  runTransactionMock,
  setDocMock,
  txGetMock,
  txSetMock,
  txUpdateMock,
  updateDocMock,
} = vi.hoisted(() => ({
  deleteDocMock: vi.fn(async () => undefined),
  runTransactionMock: vi.fn(),
  setDocMock: vi.fn(async () => undefined),
  txGetMock: vi.fn(),
  txSetMock: vi.fn(),
  txUpdateMock: vi.fn(),
  updateDocMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  deleteDoc: deleteDocMock,
  doc: vi.fn((_dbOrCol: unknown, name?: string, id?: string) =>
    name ? { name, id } : { name: 'orders', id: 'ord-tx-1' },
  ),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  query: vi.fn(),
  runTransaction: runTransactionMock,
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  setDoc: setDocMock,
  updateDoc: updateDocMock,
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { createOrder, deleteOrder, updateOrder, updateOrderStatus } from './orderService';

describe('orderService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runTransactionMock.mockImplementation(async (_db: unknown, cb: (tx: unknown) => Promise<unknown>) =>
      cb({ get: txGetMock, set: txSetMock, update: txUpdateMock }),
    );
  });

  it('gera número sequencial diário via transação ao criar pedido online', async () => {
    txGetMock
      .mockResolvedValueOnce({ exists: () => false })
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ lastNumber: 1 }) });

    const baseInput = {
      fulfillmentType: 'delivery' as const,
      items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: ' sem cebola ' }],
      customerName: ' Carlos ',
      customerPhone: '',
      address: { street: 'Rua 1', number: '12', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
      paymentMethod: 'dinheiro' as const,
      changeForCents: 2000,
      notes: '',
    };

    const first = await createOrder('u1', baseInput);
    expect(first.id).toBe('ord-tx-1');
    expect(first.orderNumber).toBe('001');
    expect(first.subtotalCents).toBe(1300);
    expect(first.totalCents).toBe(1800);
    expect(first.changeDueCents).toBe(200);
    expect(txSetMock).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'dailyOrderCounters' }),
      expect.objectContaining({ lastNumber: 1 }),
    );

    const second = await createOrder('u1', baseInput);
    expect(second.orderNumber).toBe('002');
    expect(txUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'dailyOrderCounters' }),
      expect.objectContaining({ lastNumber: 2 }),
    );
  });

  it('enfileira pedido localmente sem travar quando estiver offline', async () => {
    const onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      const order = await createOrder('u1', {
        fulfillmentType: 'retirada',
        items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 1, notes: '' }],
        customerName: 'Ana',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        paymentMethod: 'pix',
        changeForCents: null,
        notes: '',
      });

      expect(order.id).toBe('ord-tx-1');
      expect(order.orderNumber).toMatch(/^\d{4}-\d{2}$/);
      expect(setDocMock).toHaveBeenCalledTimes(1);
    } finally {
      onlineSpy.mockRestore();
    }
  });

  it('atualiza pedido existente preservando número, data e ownerId e limpando baixa se era a prazo', async () => {
    const updated = await updateOrder(
      {
        id: 'ord-abc',
        orderNumber: '1930-10',
        operationDate: '2026-12-20',
        ownerId: 'u1',
        createdAt: '2026-12-20T22:30:10.000Z',
        paymentMethod: 'a_prazo',
      },
      {
        fulfillmentType: 'retirada',
        items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 3, notes: '' }],
        customerName: 'Marcos',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        discountCents: 150,
        paymentMethod: 'pix',
        changeForCents: null,
        notes: 'Alterado',
      },
    );

    expect(updated.orderNumber).toBe('1930-10');
    expect(updated.operationDate).toBe('2026-12-20');
    expect(updated.totalCents).toBe(1800);
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-abc' },
      expect.objectContaining({
        customerName: 'Marcos',
        discountCents: 150,
        totalCents: 1800,
        creditPaid: false,
        creditPaidAt: null,
        creditSettledMethod: null,
        updatedAt: 'SERVER_TIME',
      }),
    );
  });

  it('atualiza o status e grava timestamps ao sair para entrega', async () => {
    await updateOrderStatus('ord-abc', 'saiu_para_entrega');
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-abc' },
      { status: 'saiu_para_entrega', readyAt: 'SERVER_TIME', dispatchedAt: 'SERVER_TIME', updatedAt: 'SERVER_TIME' },
    );
  });

  it('exclui pedido pelo id via deleteDoc', async () => {
    await deleteOrder('ord-abc');
    expect(deleteDocMock).toHaveBeenCalledWith({ name: 'orders', id: 'ord-abc' });
  });

  it('preserva motoboy no retorno local ao editar delivery e limpa ao virar retirada', async () => {
    const deliveryMeta = {
      id: 'ord-del',
      orderNumber: '010',
      operationDate: '2026-12-20',
      ownerId: 'u1',
      createdAt: '2026-12-20T22:00:00.000Z',
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
    };
    const deliveryUpdated = await updateOrder(deliveryMeta, {
      fulfillmentType: 'delivery',
      items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 600, quantity: 1, notes: '' }],
      customerName: 'Ana',
      customerPhone: '',
      address: { street: 'Rua A', number: '1', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
      paymentMethod: 'pix',
      changeForCents: null,
      notes: '',
    });
    expect(deliveryUpdated.motoboyExpenseTypeId).toBe('m1');
    expect(deliveryUpdated.motoboyName).toBe('João');

    const pickupUpdated = await updateOrder(deliveryMeta, {
      fulfillmentType: 'retirada',
      items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 600, quantity: 1, notes: '' }],
      customerName: 'Ana',
      customerPhone: '',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      deliveryFeeCents: 0,
      paymentMethod: 'pix',
      changeForCents: null,
      notes: '',
    });
    expect(pickupUpdated.motoboyExpenseTypeId).toBeNull();
    expect(pickupUpdated.motoboyName).toBeNull();
  });

  it('usa operationDate do turno informado no pedido e no documento de dailyOrderCounters', async () => {
    txGetMock.mockResolvedValueOnce({ exists: () => false });
    const created = await createOrder('u1', {
      fulfillmentType: 'retirada',
      items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 650, quantity: 1, notes: '' }],
      customerName: 'Ana',
      customerPhone: '',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      deliveryFeeCents: 0,
      paymentMethod: 'pix',
      changeForCents: null,
      notes: '',
      operationDate: '2026-12-31',
    });

    expect(created.operationDate).toBe('2026-12-31');
    expect(txSetMock).toHaveBeenCalledWith(
      { name: 'dailyOrderCounters', id: '2026-12-31' },
      expect.objectContaining({ operationDate: '2026-12-31', lastNumber: 1 }),
    );
  });
});
