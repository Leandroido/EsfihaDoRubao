import { describe, expect, it } from 'vitest';
import { validateIngredientList, validateOrderItems, validateProductComponents } from './arrayValidation';

describe('arrayValidation', () => {
  it('valida todos os itens de pedido inclusive após o índice 0', () => {
    const valid = { productId: 'p1', productName: 'Esfiha', unitPriceCents: 600, quantity: 2, notes: '' };
    expect(validateOrderItems([valid, valid])).toBeNull();
    expect(validateOrderItems([valid, { ...valid, quantity: 0 }])).toMatch(/quantidade/i);
    expect(validateOrderItems([valid, { ...valid, unitPriceCents: -1 }])).toMatch(/preço/i);
    expect(validateOrderItems([valid, { ...valid, productName: 'a'.repeat(81) }])).toMatch(/limite/i);
    expect(validateOrderItems([valid, { ...valid, notes: 'x'.repeat(121) }])).toMatch(/120/);
  });

  it('valida todos os ingredientes inclusive após o índice 0', () => {
    const valid = { ingredientId: 'i1', ingredientName: 'Queijo', unit: 'kg', quantity: 0.5, unitCostCents: 4000, totalCostCents: 2000 };
    expect(validateIngredientList([valid, valid])).toBeNull();
    expect(validateIngredientList([valid, { ...valid, quantity: 0 }])).toMatch(/quantidade/i);
    expect(validateIngredientList([valid, { ...valid, unitCostCents: 1.5 }])).toMatch(/custos/i);
    expect(validateIngredientList([valid, { ...valid, totalCostCents: -10 }])).toMatch(/custos/i);
    expect(validateIngredientList([valid, { ...valid, unit: 'unidade_muito_longa' }])).toMatch(/limite/i);
    expect(validateIngredientList([valid, { ...valid, ingredientId: 'i'.repeat(129) }])).toMatch(/identificador/i);
  });

  it('valida todos os componentes de produto composto inclusive após o índice 0', () => {
    const valid = { productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitCostCents: 250, totalCostCents: 500 };
    expect(validateProductComponents([valid, valid])).toBeNull();
    expect(validateProductComponents([valid, { ...valid, quantity: 1000 }])).toMatch(/quantidade/i);
    expect(validateProductComponents([valid, { ...valid, totalCostCents: -1 }])).toMatch(/custos/i);
    expect(validateProductComponents([valid, { ...valid, productId: '' }])).toMatch(/limite/i);
  });
});
