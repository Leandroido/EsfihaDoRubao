import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setMock, updateMock, commitMock, getDocsMock, docMock } = vi.hoisted(() => {
  let seq = 0;
  return {
    setMock: vi.fn(),
    updateMock: vi.fn(),
    commitMock: vi.fn(),
    getDocsMock: vi.fn(),
    docMock: vi.fn((colOrDb, colMaybe?: string, idMaybe?: string) => {
      if (typeof colMaybe === 'string' && typeof idMaybe === 'string') return `${colMaybe}/${idMaybe}`;
      seq += 1;
      return { id: `auto-${seq}`, path: `${String(colOrDb)}/auto-${seq}` };
    }),
  };
});

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, col) => col),
  doc: docMock,
  documentId: vi.fn(() => '__name__'),
  getDocs: getDocsMock,
  limit: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'TS'),
  startAfter: vi.fn(),
  where: vi.fn(),
  writeBatch: vi.fn(() => ({ set: setMock, update: updateMock, commit: commitMock })),
}));

vi.mock('./firebaseConfig', () => ({ db: {}, timestampToIso: () => '2026-12-21T10:00:00.000Z' }));

import { fetchIngredientPriceHistory, savePurchaseNoteBatch } from './purchaseNoteService';

describe('purchaseNoteService', () => {
  beforeEach(() => {
    setMock.mockReset();
    updateMock.mockReset();
    commitMock.mockReset().mockResolvedValue(undefined);
    getDocsMock.mockReset();
  });

  it('salva nota de compra atualizando existentes, criando novos e recalculando compostos', async () => {
    const composite = {
      id: 'comp-1', name: 'Recheio', unit: 'un' as const, costCents: 100, isComposite: true, yieldQuantity: 2,
      components: [{ ingredientId: 'i1', ingredientName: 'Carne', unit: 'kg' as const, quantity: 0.1, unitCostCents: 2000, totalCostCents: 200 }],
      active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
    };

    const noteId = await savePurchaseNoteBatch('u1', {
      noteDate: '2026-12-21', supplier: 'Açougue Central', notes: 'NF 102',
      items: [
        { ingredientId: 'i1', ingredientName: 'Carne', unit: 'kg', previousCostCents: 2000, newCostCents: 3000, isNew: false },
        { ingredientId: '', ingredientName: 'Cebola', unit: 'kg', previousCostCents: null, newCostCents: 450, isNew: true },
      ],
    }, [composite]);

    expect(noteId).toMatch(/^auto-/);
    expect(updateMock).toHaveBeenCalledWith('ingredients/i1', expect.objectContaining({ costCents: 3000 }));
    expect(updateMock).toHaveBeenCalledWith('ingredients/comp-1', expect.objectContaining({ costCents: 150 }));
    expect(commitMock).toHaveBeenCalledTimes(1);
  });

  it('busca histórico de preços por ingrediente', async () => {
    getDocsMock.mockResolvedValue({
      docs: [{ id: 'h1', data: () => ({ ingredientId: 'i1', ingredientName: 'Carne', unit: 'kg', previousCostCents: 2000, newCostCents: 3000, source: 'nota_compra', noteId: 'n1', supplier: 'Açougue', noteDate: '2026-12-21' }) }],
    });
    const list = await fetchIngredientPriceHistory('i1');
    expect(list).toHaveLength(1);
    expect(list[0]?.supplier).toBe('Açougue');
  });
});
