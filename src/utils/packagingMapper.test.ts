import { describe, expect, it } from 'vitest';
import {
  buildPackagingRulePayload,
  isValidProductCategory,
  mapFirestoreDocToPackagingRule,
  validatePackagingRuleInput,
} from './packagingMapper';

describe('packagingMapper', () => {
  it('valida categorias de produto suportadas', () => {
    expect(isValidProductCategory('esfiha_salgada')).toBe(true);
    expect(isValidProductCategory('esfiha_doce')).toBe(true);
    expect(isValidProductCategory('bebida')).toBe(true);
    expect(isValidProductCategory('combo')).toBe(true);
    expect(isValidProductCategory('outros')).toBe(true);
    expect(isValidProductCategory('pizza')).toBe(false);
  });

  it('mapeia documento do Firestore convertendo timestamps e sanitizando valores', () => {
    const rule = mapFirestoreDocToPackagingRule('r1', {
      category: 'esfiha_salgada',
      name: 'Caixa G',
      maxUnits: 20,
      unitCostCents: 210,
      ingredientId: ' ing-1 ',
      active: false,
      ownerId: 'u1',
      createdAt: { toDate: () => new Date('2026-01-01T10:00:00.000Z') },
      updatedAt: '2026-01-02T10:00:00.000Z',
    });
    expect(rule).toEqual({
      id: 'r1',
      category: 'esfiha_salgada',
      name: 'Caixa G',
      maxUnits: 20,
      unitCostCents: 210,
      ingredientId: 'ing-1',
      active: false,
      ownerId: 'u1',
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-02T10:00:00.000Z',
    });
  });

  it('usa defaults seguros para campos inválidos', () => {
    const rule = mapFirestoreDocToPackagingRule('r2', {
      category: 'desconhecida',
      maxUnits: 0,
      unitCostCents: -50,
      ingredientId: 'invalid id!',
    });
    expect(rule.category).toBe('outros');
    expect(rule.maxUnits).toBe(1);
    expect(rule.unitCostCents).toBe(0);
    expect(rule.ingredientId).toBeNull();
    expect(rule.active).toBe(true);
  });

  it('valida campos de entrada antes da gravação', () => {
    const valid = {
      category: 'esfiha_doce' as const,
      name: 'Caixa Doce',
      maxUnits: 6,
      unitCostCents: 120,
      ingredientId: null,
      active: true,
    };
    expect(validatePackagingRuleInput(valid)).toBeNull();
    expect(validatePackagingRuleInput({ ...valid, name: 'A' })).toMatch(/nome/i);
    expect(validatePackagingRuleInput({ ...valid, maxUnits: 0 })).toMatch(/capacidade/i);
    expect(validatePackagingRuleInput({ ...valid, unitCostCents: -1 })).toMatch(/custo/i);
    expect(validatePackagingRuleInput({ ...valid, ingredientId: 'bad id!' })).toMatch(/insumo/i);
  });

  it('monta payload sanitizado com ownerId', () => {
    const payload = buildPackagingRulePayload(
      {
        category: 'esfiha_salgada',
        name: '  Caixa M  ',
        maxUnits: 10,
        unitCostCents: 140,
        ingredientId: '  ',
        active: true,
      },
      'user-1',
    );
    expect(payload).toEqual({
      category: 'esfiha_salgada',
      name: 'Caixa M',
      maxUnits: 10,
      unitCostCents: 140,
      ingredientId: null,
      active: true,
      ownerId: 'user-1',
    });
  });
});
