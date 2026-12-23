import { describe, expect, it } from 'vitest';
import { buildProductPayload, mapFirestoreDocToProduct } from './productMapper';

describe('productMapper', () => {
  it('monta payload de produto composto somando custo dos componentes e zerando ingredientes', () => {
    const payload = buildProductPayload({
      code: ' c02 ',
      name: ' Combo 2 Esfihas ',
      category: 'combo',
      priceCents: 1200,
      isComposite: true,
      ingredients: [{ ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 5, totalCostCents: 250 }],
      components: [
        { productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitCostCents: 250, totalCostCents: 500 },
      ],
      active: true,
    });

    expect(payload.code).toBe('C02');
    expect(payload.name).toBe('Combo 2 Esfihas');
    expect(payload.isComposite).toBe(true);
    expect(payload.costCents).toBe(500);
    expect(payload.ingredients).toEqual([]);
    expect(payload.components).toHaveLength(1);
  });

  it('mapeia documento do Firestore preservando código, flag e componentes', () => {
    const product = mapFirestoreDocToProduct(
      'c1',
      {
        code: '15',
        name: 'Combo Família',
        category: 'combo',
        priceCents: 5000,
        isComposite: true,
        components: [{ productId: 'p1', productName: 'Esfiha Carne', quantity: 5, unitCostCents: 250, totalCostCents: 1250 }],
        active: true,
        ownerId: 'u1',
        createdAt: '2026-12-21T00:00:00Z',
        updatedAt: '2026-12-21T00:00:00Z',
      },
      (v) => String(v),
    );

    expect(product.code).toBe('15');
    expect(product.isComposite).toBe(true);
    expect(product.costCents).toBe(1250);
    expect(product.components).toHaveLength(1);
  });
});
