import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setMock, updateMock, commitMock, docMock, collectionMock } = vi.hoisted(() => {
  let seq = 0;
  return {
    setMock: vi.fn(),
    updateMock: vi.fn(),
    commitMock: vi.fn(),
    docMock: vi.fn((colOrDb, colMaybe?: string, idMaybe?: string) => {
      if (typeof colMaybe === 'string' && typeof idMaybe === 'string') return `${colMaybe}/${idMaybe}`;
      seq += 1;
      return { id: `auto-${seq}`, path: `${String(colOrDb)}/auto-${seq}` };
    }),
    collectionMock: vi.fn((_db, col) => col),
  };
});

vi.mock('firebase/firestore', () => ({
  collection: collectionMock,
  doc: docMock,
  documentId: vi.fn(() => '__name__'),
  getDocs: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'TS'),
  startAfter: vi.fn(),
  updateDoc: updateMock,
  writeBatch: vi.fn(() => ({ set: setMock, update: updateMock, commit: commitMock })),
}));

vi.mock('./firebaseConfig', () => ({ db: {}, timestampToIso: () => '2026-12-21T00:00:00.000Z' }));

import { createIngredient, toggleIngredientActive, updateIngredient } from './ingredientService';

describe('ingredientService', () => {
  beforeEach(() => {
    setMock.mockReset();
    updateMock.mockReset().mockResolvedValue(undefined);
    commitMock.mockReset().mockResolvedValue(undefined);
  });

  it('cria ingrediente simples e grava entrada inicial no histórico em lote', async () => {
    const id = await createIngredient('u1', { name: '  Queijo  ', unit: 'kg', costCents: 4590.4, active: true });
    expect(id).toMatch(/^auto-/);
    expect(setMock).toHaveBeenCalledTimes(2);
    expect(setMock).toHaveBeenNthCalledWith(1, expect.objectContaining({ path: expect.stringContaining('ingredients/') }), expect.objectContaining({
      name: 'Queijo', unit: 'kg', costCents: 4590, active: true, ownerId: 'u1',
    }));
    expect(setMock).toHaveBeenNthCalledWith(2, expect.objectContaining({ path: expect.stringContaining('ingredientPriceHistory/') }), expect.objectContaining({
      ingredientName: 'Queijo', previousCostCents: null, newCostCents: 4590, source: 'manual',
    }));
    expect(commitMock).toHaveBeenCalledTimes(1);
  });

  it('atualiza ingrediente, registra histórico quando preço muda e alterna status ativo', async () => {
    await updateIngredient('ing-1', { name: 'Frango', unit: 'g', costCents: 8, active: false }, { ownerId: 'u1', previousCostCents: 5 });
    expect(updateMock).toHaveBeenCalledWith('ingredients/ing-1', expect.objectContaining({ name: 'Frango', unit: 'g', costCents: 8, active: false }));
    expect(setMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ ingredientId: 'ing-1', previousCostCents: 5, newCostCents: 8 }));
    await toggleIngredientActive('ing-1', true);
    expect(updateMock).toHaveBeenCalledWith('ingredients/ing-1', expect.objectContaining({ active: true }));
  });
});
