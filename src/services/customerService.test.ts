import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDocMock, getDocsMock, setDocMock, updateDocMock, deleteDocMock, findLatestOrderMock } = vi.hoisted(() => ({
  getDocMock: vi.fn(),
  getDocsMock: vi.fn(),
  setDocMock: vi.fn(async () => undefined),
  updateDocMock: vi.fn(async () => undefined),
  deleteDocMock: vi.fn(async () => undefined),
  findLatestOrderMock: vi.fn<() => Promise<unknown>>(async () => null),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  deleteDoc: deleteDocMock,
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ name, id })),
  documentId: vi.fn(() => '__name__'),
  getDoc: getDocMock,
  getDocs: getDocsMock,
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  setDoc: setDocMock,
  startAfter: vi.fn(),
  updateDoc: updateDocMock,
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v ?? ''),
}));

vi.mock('./orderService', () => ({
  findLatestOrderByPhone: findLatestOrderMock,
}));

import {
  deleteCustomerRecord,
  getCustomerRecordByPhone,
  listCustomers,
  lookupCustomerByPhone,
  saveCustomerRecord,
  upsertCustomerFromOrder,
} from './customerService';

describe('customerService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retorna null para telefone curto e busca registro existente em customers', async () => {
    expect(await getCustomerRecordByPhone('1234')).toBeNull();
    expect(getDocMock).not.toHaveBeenCalled();

    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ phoneKey: '12991234567', phone: '12991234567', name: 'Ana', address: {}, deliveryFeeCents: 0, deliveryNotes: '', ownerId: 'u1', createdAt: '', updatedAt: '' }),
    });
    const found = await getCustomerRecordByPhone('(12) 99123-4567');
    expect(found?.name).toBe('Ana');
  });

  it('lista clientes ordenados por nome e exclui por phoneKey', async () => {
    getDocsMock.mockResolvedValueOnce({
      docs: [
        { id: '12999990002', data: () => ({ phone: '12999990002', name: 'Zé', address: {}, deliveryFeeCents: 0, deliveryNotes: '' }) },
        { id: '12999990001', data: () => ({ phone: '12999990001', name: 'Ana', address: {}, deliveryFeeCents: 0, deliveryNotes: '' }) },
      ],
    });
    const items = await listCustomers();
    expect(items.map((i) => i.name)).toEqual(['Ana', 'Zé']);
    await deleteCustomerRecord('12999990001');
    expect(deleteDocMock).toHaveBeenCalledWith({ name: 'customers', id: '12999990001' });
  });

  it('bloqueia duplicidade ao criar novo cliente e permite editar existente', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => true, data: () => ({}) });
    await expect(
      saveCustomerRecord('u1', { phone: '12991234567', name: 'Ana', address: { street: '', number: '', neighborhood: '', complement: '' }, deliveryFeeCents: 0, deliveryNotes: '' }),
    ).rejects.toThrow(/Já existe um cliente/i);

    getDocMock
      .mockResolvedValueOnce({ exists: () => true, data: () => ({}) })
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ phoneKey: '12991234567', phone: '12991234567', name: 'Ana Silva', address: {}, deliveryFeeCents: 0, deliveryNotes: '' }) });
    const updated = await saveCustomerRecord(
      'u1',
      { phone: '12991234567', name: 'Ana Silva', address: { street: '', number: '', neighborhood: '', complement: '' }, deliveryFeeCents: 0, deliveryNotes: '' },
      '12991234567',
    );
    expect(updateDocMock).toHaveBeenCalledTimes(1);
    expect(updated.name).toBe('Ana Silva');
  });

  it('recorre ao último pedido no lookup quando não há cadastro e preserva nome no upsert', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => false });
    findLatestOrderMock.mockResolvedValueOnce({
      customerPhone: '12991234567',
      customerName: 'Pedido Antigo',
      address: { street: 'Rua X', number: '1', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
    });
    const lookup = await lookupCustomerByPhone('12991234567');
    expect(lookup?.source).toBe('order');
    expect(lookup?.customerName).toBe('Pedido Antigo');

    getDocMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ name: 'Nome Fixo', address: {}, deliveryFeeCents: 0, deliveryNotes: '' }),
    });
    await upsertCustomerFromOrder('u1', {
      fulfillmentType: 'retirada',
      items: [],
      customerName: 'Outro Nome',
      customerPhone: '12991234567',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      deliveryFeeCents: 0,
      paymentMethod: 'a_prazo',
      changeForCents: null,
      notes: '',
    });
    expect(updateDocMock).toHaveBeenCalledWith(
      { name: 'customers', id: '12991234567' },
      expect.objectContaining({ name: 'Nome Fixo' }),
    );
  });
});
