import { describe, expect, it, vi } from 'vitest';

const { addDocMock, deleteDocMock, setDocMock, updateDocMock } = vi.hoisted(() => ({
  addDocMock: vi.fn(async () => ({ id: 'ord-abc' })),
  deleteDocMock: vi.fn(async () => undefined),
  setDocMock: vi.fn(async () => undefined),
  updateDocMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  addDoc: addDocMock,
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  deleteDoc: deleteDocMock,
  doc: vi.fn((_dbOrCol: unknown, name?: string, id?: string) =>
    name ? { name, id } : { name: 'orders', id: 'ord-offline-1' },
  ),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  query: vi.fn(),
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
  it('grava snapshot de itens e totais em centavos ao criar pedido', async () => {
    const order = await createOrder('u1', {
      fulfillmentType: 'delivery',
      items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: ' sem cebola ' }],
      customerName: ' Carlos ',
      customerPhone: '',
      address: { street: 'Rua 1', number: '12', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
      paymentMethod: 'dinheiro',
      changeForCents: 2000,
      notes: '',
    });

    expect(order.id).toBe('ord-abc');
    expect(order.subtotalCents).toBe(1300);
    expect(order.totalCents).toBe(1800);
    expect(order.changeDueCents).toBe(200);
    expect(order.items[0].notes).toBe('sem cebola');
    expect(addDocMock).toHaveBeenCalledTimes(1);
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

      expect(order.id).toBe('ord-offline-1');
      expect(setDocMock).toHaveBeenCalledTimes(1);
    } finally {
      onlineSpy.mockRestore();
    }
  });

  it('atualiza pedido existente preservando número, data e ownerId originais', async () => {
    const updated = await updateOrder(
      {
        id: 'ord-abc',
        orderNumber: '1930-10',
        operationDate: '2026-12-20',
        ownerId: 'u1',
        createdAt: '2026-12-20T22:30:10.000Z',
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
    expect(updated.subtotalCents).toBe(1950);
    expect(updated.totalCents).toBe(1800);
    expect(updated.status).toBe('em_preparo');
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-abc' },
      expect.objectContaining({
        customerName: 'Marcos',
        discountCents: 150,
        totalCents: 1800,
        updatedAt: 'SERVER_TIME',
      }),
    );
  });

  it('atualiza apenas o status e timestamp do pedido', async () => {
    await updateOrderStatus('ord-abc', 'saiu_para_entrega');
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'orders', id: 'ord-abc' },
      { status: 'saiu_para_entrega', updatedAt: 'SERVER_TIME' },
    );
  });

  it('exclui pedido pelo id via deleteDoc', async () => {
    await deleteOrder('ord-abc');
    expect(deleteDocMock).toHaveBeenCalledWith({ name: 'orders', id: 'ord-abc' });
  });
});
