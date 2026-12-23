import { describe, expect, it, vi } from 'vitest';

const { addDocMock, deleteDocMock, updateDocMock } = vi.hoisted(() => ({
  addDocMock: vi.fn(async () => ({ id: 'ord-abc' })),
  deleteDocMock: vi.fn(async () => undefined),
  updateDocMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  addDoc: addDocMock,
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  deleteDoc: deleteDocMock,
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ name, id })),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  updateDoc: updateDocMock,
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { createOrder, deleteOrder, updateOrderStatus } from './orderService';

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
