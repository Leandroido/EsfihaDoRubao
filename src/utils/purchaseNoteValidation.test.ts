import { describe, expect, it } from 'vitest';
import type { UnitConversion } from '@/src/types/catalog';
import { calculateNormalizedUnitCostCents, validatePurchaseNoteInput } from './purchaseNoteValidation';

const CONVERSIONS: UnitConversion[] = [
  { id: 'c1', fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'c2', fromUnit: 'cx', toUnit: 'kg', factor: 5, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('purchaseNoteValidation', () => {
  const validItem = {
    ingredientId: 'i1',
    ingredientName: 'Queijo',
    unit: 'kg' as const,
    previousCostCents: 4000,
    newCostCents: 4200,
    isNew: false,
  };

  it('valida cabeçalho e itens da nota de compra com e sem campos opcionais', () => {
    expect(validatePurchaseNoteInput({ noteDate: '2026-12-21', supplier: 'Laticínio', notes: '', items: [validItem] })).toBeNull();
    expect(validatePurchaseNoteInput({
      noteDate: '2026-12-21',
      supplier: 'Laticínio',
      notes: '',
      items: [{ ...validItem, brand: 'Scala', packageQuantity: 2, packageUnit: 'kg', totalPriceCents: 8400 }],
    })).toBeNull();
    expect(validatePurchaseNoteInput({ noteDate: '21/12/2026', supplier: '', notes: '', items: [validItem] })).not.toBeNull();
    expect(validatePurchaseNoteInput({ noteDate: '2026-12-21', supplier: '', notes: '', items: [] })).not.toBeNull();
    expect(validatePurchaseNoteInput({
      noteDate: '2026-12-21', supplier: '', notes: '',
      items: [{ ...validItem, newCostCents: -10 }],
    })).not.toBeNull();
    expect(validatePurchaseNoteInput({
      noteDate: '2026-12-21', supplier: '', notes: '',
      items: [{ ...validItem, packageQuantity: 0 }],
    })).not.toBeNull();
    expect(validatePurchaseNoteInput({
      noteDate: '2026-12-21', supplier: '', notes: '',
      items: [{ ...validItem, brand: 'A'.repeat(61) }],
    })).not.toBeNull();
  });

  it('calcula custo unitário normalizado na mesma unidade e com conversão de unidades', () => {
    expect(calculateNormalizedUnitCostCents({
      totalPriceCents: 9000,
      packageQuantity: 2,
      packageUnit: 'kg',
      baseUnit: 'kg',
      conversions: CONVERSIONS,
    })).toBe(4500);

    expect(calculateNormalizedUnitCostCents({
      totalPriceCents: 4500,
      packageQuantity: 1.5,
      packageUnit: 'kg',
      baseUnit: 'g',
      conversions: CONVERSIONS,
    })).toBe(3);

    expect(calculateNormalizedUnitCostCents({
      totalPriceCents: 25000,
      packageQuantity: 1,
      packageUnit: 'cx',
      baseUnit: 'g',
      conversions: CONVERSIONS,
    })).toBe(5);
  });

  it('retorna null quando não há conversão ativa ou valores são inválidos', () => {
    expect(calculateNormalizedUnitCostCents({
      totalPriceCents: 1000,
      packageQuantity: 1,
      packageUnit: 'l',
      baseUnit: 'g',
      conversions: CONVERSIONS,
    })).toBeNull();

    expect(calculateNormalizedUnitCostCents({
      totalPriceCents: 1000,
      packageQuantity: 0,
      packageUnit: 'kg',
      baseUnit: 'kg',
      conversions: CONVERSIONS,
    })).toBeNull();

    expect(calculateNormalizedUnitCostCents({
      totalPriceCents: -50,
      packageQuantity: 1,
      packageUnit: 'kg',
      baseUnit: 'kg',
      conversions: CONVERSIONS,
    })).toBeNull();
  });
});
