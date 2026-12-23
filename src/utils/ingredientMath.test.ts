import { describe, expect, it } from 'vitest';
import type { Ingredient } from '@/src/types/catalog';
import {
  calculateCompositeIngredientUnitCostCents,
  calculateIngredientLineCostCents,
  calculateProductCostCents,
  calculateProductProfitCents,
  getProductIngredientCostCents,
  parseQuantity,
  recalculateCompositeIngredients,
} from './ingredientMath';

describe('ingredientMath', () => {
  it('calcula custo da linha de ingrediente em centavos inteiros', () => {
    expect(calculateIngredientLineCostCents(350, 2)).toBe(700);
    expect(calculateIngredientLineCostCents(4000, 0.05)).toBe(200);
    expect(calculateIngredientLineCostCents(-100, 2)).toBe(0);
    expect(calculateIngredientLineCostCents(100, 0)).toBe(0);
  });

  it('soma o custo total dos ingredientes do produto', () => {
    expect(calculateProductCostCents([
      { ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 4, totalCostCents: 200 },
      { ingredientId: 'i2', ingredientName: 'Massa', unit: 'un', quantity: 1, unitCostCents: 80, totalCostCents: 80 },
    ])).toBe(280);
  });

  it('calcula lucro apenas quando o produto possui ingredientes cadastrados', () => {
    expect(getProductIngredientCostCents({ costCents: 250, ingredients: [] })).toBeNull();
    expect(calculateProductProfitCents({ priceCents: 650, costCents: 250, ingredients: [] })).toBeNull();

    const withIngredients = {
      priceCents: 650,
      costCents: 280,
      ingredients: [
        { ingredientId: 'i1', ingredientName: 'Carne', unit: 'g' as const, quantity: 50, unitCostCents: 4, totalCostCents: 200 },
        { ingredientId: 'i2', ingredientName: 'Massa', unit: 'un' as const, quantity: 1, unitCostCents: 80, totalCostCents: 80 },
      ],
    };
    expect(getProductIngredientCostCents(withIngredients)).toBe(280);
    expect(calculateProductProfitCents(withIngredients)).toBe(370);
    expect(calculateProductProfitCents({ ...withIngredients, costCents: undefined })).toBe(370);

    const p1 = { id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada' as const, active: true, ownerId: 'u1', createdAt: '', updatedAt: '', ...withIngredients };
    const composite = {
      priceCents: 1200,
      isComposite: true,
      components: [{ productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitCostCents: 280, totalCostCents: 560 }],
    };
    const byId = new Map([['p1', p1]]);
    expect(getProductIngredientCostCents(composite, byId)).toBe(560);
    expect(calculateProductProfitCents(composite, byId)).toBe(640);
  });

  it('calcula custo unitário de ingrediente composto e recalcula cascata', () => {
    const components = [
      { ingredientId: 'i1', ingredientName: 'Carne', unit: 'kg' as const, quantity: 1, unitCostCents: 3000, totalCostCents: 3000 },
      { ingredientId: 'i2', ingredientName: 'Tempero', unit: 'un' as const, quantity: 2, unitCostCents: 250, totalCostCents: 500 },
    ];
    expect(calculateCompositeIngredientUnitCostCents(components, 10)).toBe(350);
    const composite: Ingredient = {
      id: 'c1', name: 'Recheio', unit: 'un', costCents: 350, isComposite: true, yieldQuantity: 10,
      components, active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
    };
    const updated = recalculateCompositeIngredients([composite], new Map([['i1', 4000]]));
    expect(updated).toHaveLength(1);
    expect(updated[0]?.newCostCents).toBe(450);
  });

  it('valida parsing de quantidades decimais e rejeita inválidas', () => {
    expect(parseQuantity('1,5')).toBe(1.5);
    expect(parseQuantity('2')).toBe(2);
    expect(parseQuantity('0')).toBeNull();
    expect(parseQuantity('abc')).toBeNull();
  });
});
