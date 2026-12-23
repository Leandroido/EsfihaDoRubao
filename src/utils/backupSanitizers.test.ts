import { describe, expect, it } from 'vitest';
import { sanitizeIngredientRecord, sanitizeProductRecord, sanitizeSimpleRecord } from './backupSanitizers';

describe('backupSanitizers', () => {
  it('sanitiza ingrediente simples e composto com whitelist segura', () => {
    expect(sanitizeIngredientRecord({ name: 'A' }, 'u1')).toBeNull();

    const simple = sanitizeIngredientRecord({ name: ' Farinha ', unit: 'kg', costCents: 850, extra: 'x' }, 'u1');
    expect(simple).toEqual({ name: 'Farinha', unit: 'kg', costCents: 850, active: true, ownerId: 'u1' });

    const composite = sanitizeIngredientRecord({
      name: 'Massa',
      unit: 'kg',
      costCents: 600,
      isComposite: true,
      yieldQuantity: 2,
      components: [{ ingredientId: 'i1', ingredientName: 'Farinha', unit: 'kg', quantity: 1, unitCostCents: 500, totalCostCents: 500 }],
    }, 'u1');
    expect(composite?.isComposite).toBe(true);
    expect(composite?.yieldQuantity).toBe(2);
    expect(composite?.components).toHaveLength(1);
  });

  it('sanitiza produto simples e combo composto rejeitando preço zero', () => {
    expect(sanitizeProductRecord({ name: 'Esfiha', priceCents: 0 }, 'u1')).toBeNull();

    const combo = sanitizeProductRecord({
      name: 'Combo 10',
      category: 'combo',
      priceCents: 5000,
      costCents: 2000,
      isComposite: true,
      components: [{ productId: 'p1', productName: 'Carne', quantity: 10, unitCostCents: 200, totalCostCents: 2000 }],
      unavailable: true,
    }, 'u1');
    expect(combo).toMatchObject({ name: 'Combo 10', category: 'combo', priceCents: 5000, isComposite: true, unavailable: true, ownerId: 'u1' });
  });

  it('sanitiza coleções auxiliares e força isPrimaryOwner false em invitedUsers', () => {
    expect(sanitizeSimpleRecord('measurementUnits', { code: 'kg', name: 'Quilo' }, 'u1')).toEqual({
      code: 'kg', name: 'Quilo', active: true, ownerId: 'u1',
    });
    expect(sanitizeSimpleRecord('unitConversions', { fromUnit: 'kg', toUnit: 'kg', factor: 1 }, 'u1')).toBeNull();
    expect(sanitizeSimpleRecord('unitConversions', { fromUnit: 'kg', toUnit: 'g', factor: 1000 }, 'u1')).toEqual({
      fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true, ownerId: 'u1',
    });
    expect(sanitizeSimpleRecord('deliveryZones', { neighborhood: 'Centro', feeCents: 500 }, 'u1')).toEqual({
      neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1',
    });
    expect(sanitizeSimpleRecord('purchaseNotes', {
      noteDate: '2026-12-20', supplier: 'Atacado', notes: '', items: [{ ingredientId: 'i1', ingredientName: 'Farinha', unit: 'kg', previousCostCents: 500, newCostCents: 600, isNew: false }],
    }, 'u1')).toMatchObject({ itemsCount: 1, ownerId: 'u1' });
    expect(sanitizeSimpleRecord('ingredientPriceHistory', {
      ingredientId: 'i1', ingredientName: 'Farinha', unit: 'kg', previousCostCents: null, newCostCents: 600, source: 'manual', noteId: null, supplier: '', noteDate: '2026-12-20',
    }, 'u1')).toMatchObject({ source: 'manual', previousCostCents: null, ownerId: 'u1' });
    expect(sanitizeSimpleRecord('invitedUsers', {
      email: 'USER@EXAMPLE.COM', name: 'Maria', role: 'admin', active: true, isPrimaryOwner: true,
    }, 'u1')).toEqual({
      email: 'user@example.com', name: 'Maria', role: 'admin', active: true, isPrimaryOwner: false, invitedBy: 'u1',
    });
    expect(sanitizeSimpleRecord('storeSettings', {
      pixKey: '11999999999', pixMerchantName: 'Rubao', pixMerchantCity: 'Caraguatatuba',
    }, 'u1')).toEqual({
      pixKey: '11999999999', pixMerchantName: 'Rubao', pixMerchantCity: 'Caraguatatuba', updatedBy: 'u1',
    });
  });
});
