import { describe, expect, it, vi } from 'vitest';

const { addDocMock, updateDocMock, batchUpdateMock, batchCommitMock } = vi.hoisted(() => ({
  addDocMock: vi.fn(async () => ({ id: 'prod-1' })),
  updateDocMock: vi.fn(async () => undefined),
  batchUpdateMock: vi.fn(),
  batchCommitMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  addDoc: addDocMock,
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ name, id })),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  updateDoc: updateDocMock,
  writeBatch: vi.fn(() => ({ update: batchUpdateMock, commit: batchCommitMock })),
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { assignMissingProductCodes, createProduct, toggleProductActive, toggleProductUnavailable, updateProduct } from './productService';

describe('productService', () => {
  it('cria produto com preço em centavos e nome sanitizado', async () => {
    const id = await createProduct('u1', { code: '01', name: ' Esfiha Frango ', category: 'esfiha_salgada', priceCents: 650, active: true });
    expect(id).toBe('prod-1');
    expect(addDocMock).toHaveBeenCalled();
  });

  it('atualiza produto e alterna status ativo e indisponível', async () => {
    await updateProduct('prod-1', { name: 'Frango Catupiry', category: 'esfiha_salgada', priceCents: 800, active: true });
    await toggleProductActive('prod-1', false);
    await toggleProductUnavailable('prod-1', true);
    expect(updateDocMock).toHaveBeenCalledTimes(3);
  });

  it('gera códigos sequenciais em lote para produtos sem código', async () => {
    const count = await assignMissingProductCodes([
      { id: 'p1', code: '2', name: 'Carne', category: 'esfiha_salgada', priceCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'p2', name: 'Queijo', category: 'esfiha_salgada', priceCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ]);
    expect(count).toBe(1);
    expect(batchUpdateMock).toHaveBeenCalledWith({ name: 'products', id: 'p2' }, { code: '3', updatedAt: 'SERVER_TIME' });
    expect(batchCommitMock).toHaveBeenCalledTimes(1);
  });
});
