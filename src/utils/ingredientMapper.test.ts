import { describe, expect, it } from 'vitest';
import { buildIngredientPayload, mapFirestoreDocToIngredient } from './ingredientMapper';
import { mapFirestoreDocToPriceHistoryEntry, mapFirestoreDocToPurchaseNote } from './purchaseNoteMapper';

describe('ingredientMapper', () => {
  it('monta payload de ingrediente composto calculando custo unitário pelo rendimento', () => {
    const payload = buildIngredientPayload({
      name: '  Massa Base  ',
      unit: 'g',
      costCents: 0,
      isComposite: true,
      yieldQuantity: 1000,
      components: [
        { ingredientId: 'i1', ingredientName: 'Farinha', unit: 'kg', quantity: 1, unitCostCents: 600, totalCostCents: 600 },
        { ingredientId: 'i2', ingredientName: 'Óleo', unit: 'ml', quantity: 100, unitCostCents: 2, totalCostCents: 200 },
      ],
      active: true,
    });
    expect(payload.name).toBe('Massa Base');
    expect(payload.isComposite).toBe(true);
    expect(payload.yieldQuantity).toBe(1000);
    expect(payload.costCents).toBe(1);
    expect(payload.components).toHaveLength(2);
  });

  it('mapeia documentos de ingrediente, nota de compra e histórico', () => {
    const ing = mapFirestoreDocToIngredient('i1', { name: 'Massa', unit: 'un', costCents: 50, active: true, isComposite: false }, () => 'iso');
    expect(ing.id).toBe('i1');
    expect(ing.isComposite).toBe(false);

    const note = mapFirestoreDocToPurchaseNote('n1', {
      noteDate: '2026-12-21', supplier: 'Atacadão', notes: 'Compra mensal', itemsCount: 1,
      items: [{ ingredientId: 'i1', ingredientName: 'Farinha', unit: 'kg', previousCostCents: 500, newCostCents: 550, isNew: false }],
    }, () => 'iso');
    expect(note.supplier).toBe('Atacadão');
    expect(note.items[0]?.newCostCents).toBe(550);

    const hist = mapFirestoreDocToPriceHistoryEntry('h1', {
      ingredientId: 'i1', ingredientName: 'Farinha', unit: 'kg', previousCostCents: 500, newCostCents: 550,
      source: 'nota_compra', noteId: 'n1', supplier: 'Atacadão', noteDate: '2026-12-21',
    }, () => 'iso');
    expect(hist.source).toBe('nota_compra');
    expect(hist.noteId).toBe('n1');
  });
});
