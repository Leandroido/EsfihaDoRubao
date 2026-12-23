import { describe, expect, it } from 'vitest';
import { validatePurchaseNoteInput } from './purchaseNoteValidation';

describe('purchaseNoteValidation', () => {
  const validItem = {
    ingredientId: 'i1',
    ingredientName: 'Queijo',
    unit: 'kg' as const,
    previousCostCents: 4000,
    newCostCents: 4200,
    isNew: false,
  };

  it('valida cabeçalho e itens da nota de compra', () => {
    expect(validatePurchaseNoteInput({ noteDate: '2026-12-21', supplier: 'Laticínio', notes: '', items: [validItem] })).toBeNull();
    expect(validatePurchaseNoteInput({ noteDate: '21/12/2026', supplier: '', notes: '', items: [validItem] })).not.toBeNull();
    expect(validatePurchaseNoteInput({ noteDate: '2026-12-21', supplier: '', notes: '', items: [] })).not.toBeNull();
    expect(validatePurchaseNoteInput({
      noteDate: '2026-12-21', supplier: '', notes: '',
      items: [{ ...validItem, newCostCents: -10 }],
    })).not.toBeNull();
  });
});
