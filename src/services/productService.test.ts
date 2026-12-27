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
  documentId: vi.fn(() => '__name__'),
  getDocs: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  startAfter: vi.fn(),
  updateDoc: updateDocMock,
  writeBatch: vi.fn(() => ({ update: batchUpdateMock, commit: batchCommitMock })),
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { assignMissingProductCodes, createProduct, recodeProductsByCategory, toggleProductActive, toggleProductUnavailable, updateProduct } from './productService';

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

  it('gera códigos sequenciais em lote por categoria para produtos sem código', async () => {
    batchUpdateMock.mockClear();
    batchCommitMock.mockClear();
    const count = await assignMissingProductCodes([
      { id: 'p1', code: '2', name: 'Carne', category: 'esfiha_salgada', priceCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'p2', name: 'Queijo', category: 'esfiha_salgada', priceCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'p3', name: 'Chocolate', category: 'esfiha_doce', priceCents: 900, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ]);
    expect(count).toBe(2);
    expect(batchUpdateMock).toHaveBeenCalledWith({ name: 'products', id: 'p2' }, { code: '003', updatedAt: 'SERVER_TIME' });
    expect(batchUpdateMock).toHaveBeenCalledWith({ name: 'products', id: 'p3' }, { code: '100', updatedAt: 'SERVER_TIME' });
    expect(batchCommitMock).toHaveBeenCalledTimes(1);
  });

  it('recadastra códigos de todos os produtos por centena da categoria', async () => {
    batchUpdateMock.mockClear();
    batchCommitMock.mockClear();
    const count = await recodeProductsByCategory([
      { id: 's1', code: '10', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd1', code: '11', name: 'Esfiha Nutella', category: 'esfiha_doce', priceCents: 950, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'b1', code: '200', name: 'Água', category: 'bebida', priceCents: 400, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ]);
    expect(count).toBe(2);
    expect(batchUpdateMock).toHaveBeenCalledWith({ name: 'products', id: 's1' }, { code: '001', updatedAt: 'SERVER_TIME' });
    expect(batchUpdateMock).toHaveBeenCalledWith({ name: 'products', id: 'd1' }, { code: '100', updatedAt: 'SERVER_TIME' });
    expect(batchCommitMock).toHaveBeenCalledTimes(1);
  });
});
