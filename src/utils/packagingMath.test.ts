import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { PackagingRule } from '@/src/types/packaging';
import { calculateOrderPackaging } from './packagingMath';

const makeRule = (overrides: Partial<PackagingRule>): PackagingRule => ({
  id: 'rule-1',
  category: 'esfiha_salgada',
  name: 'Caixa',
  maxUnits: 10,
  unitCostCents: 100,
  ingredientId: null,
  active: true,
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

const RULES: PackagingRule[] = [
  makeRule({ id: 'salg-p', category: 'esfiha_salgada', name: 'Caixa P', maxUnits: 4, unitCostCents: 80 }),
  makeRule({ id: 'salg-m', category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 10, unitCostCents: 140 }),
  makeRule({ id: 'salg-g', category: 'esfiha_salgada', name: 'Caixa G', maxUnits: 20, unitCostCents: 220 }),
  makeRule({ id: 'salg-off', category: 'esfiha_salgada', name: 'Inativa', maxUnits: 5, unitCostCents: 50, active: false }),
  makeRule({ id: 'doce-p', category: 'esfiha_doce', name: 'Caixa Doce', maxUnits: 6, unitCostCents: 120, ingredientId: 'ing-doce' }),
];

describe('calculateOrderPackaging', () => {
  it('retorna zero quando não há regras para a categoria (ex.: bebida)', () => {
    const result = calculateOrderPackaging(
      [{ productId: 'coca', quantity: 3, category: 'bebida' }],
      RULES,
    );
    expect(result).toEqual({ totalPackagingCostCents: 0, breakdown: [] });
  });

  it('seleciona a menor embalagem compatível e ignora regras inativas', () => {
    const result = calculateOrderPackaging(
      [{ productId: 'carne', quantity: 5, category: 'esfiha_salgada' }],
      RULES,
    );
    expect(result.totalPackagingCostCents).toBe(140);
    expect(result.breakdown).toEqual([
      { ruleId: 'salg-m', category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 10, quantity: 1, unitCostCents: 140, totalCostCents: 140 },
    ]);
  });

  it('usa múltiplas caixas máximas e menor encaixe para o restante', () => {
    const result = calculateOrderPackaging(
      [{ productId: 'carne', quantity: 43, category: 'esfiha_salgada' }],
      RULES,
    );
    expect(result.totalPackagingCostCents).toBe(520);
    expect(result.breakdown).toHaveLength(2);
    expect(result.breakdown[0]).toMatchObject({ ruleId: 'salg-g', quantity: 2, totalCostCents: 440 });
    expect(result.breakdown[1]).toMatchObject({ ruleId: 'salg-p', quantity: 1, totalCostCents: 80 });
  });

  it('não adiciona caixa extra quando o total é múltiplo exato da maior embalagem', () => {
    const result = calculateOrderPackaging(
      [{ productId: 'carne', quantity: 40, category: 'esfiha_salgada' }],
      RULES,
    );
    expect(result.totalPackagingCostCents).toBe(440);
    expect(result.breakdown).toHaveLength(1);
    expect(result.breakdown[0]).toMatchObject({ ruleId: 'salg-g', quantity: 2 });
  });

  it('prioriza o custo do insumo vinculado quando presente em ingredientsMap', () => {
    const ingredientsMap = new Map([['ing-doce', { costCents: 155 }]]);
    const result = calculateOrderPackaging(
      [{ productId: 'choco', quantity: 4, category: 'esfiha_doce' }],
      RULES,
      ingredientsMap,
    );
    expect(result.totalPackagingCostCents).toBe(155);
    expect(result.breakdown[0]).toMatchObject({ ruleId: 'doce-p', unitCostCents: 155, totalCostCents: 155 });
  });

  it('usa fallback unitCostCents quando insumo vinculado não é encontrado', () => {
    const result = calculateOrderPackaging(
      [{ productId: 'choco', quantity: 4, category: 'esfiha_doce' }],
      RULES,
      new Map(),
    );
    expect(result.totalPackagingCostCents).toBe(120);
  });

  it('desmembra combos em componentes usando productsMap', () => {
    const productsMap = new Map<string, Pick<Product, 'category' | 'isComposite' | 'components'>>([
      ['p-carne', { category: 'esfiha_salgada' }],
      ['p-doce', { category: 'esfiha_doce' }],
      ['p-refri', { category: 'bebida' }],
      ['combo-1', {
        category: 'combo',
        isComposite: true,
        components: [
          { productId: 'p-carne', productName: 'Carne', quantity: 6, unitCostCents: 0, totalCostCents: 0 },
          { productId: 'p-doce', productName: 'Doce', quantity: 2, unitCostCents: 0, totalCostCents: 0 },
          { productId: 'p-refri', productName: 'Refri', quantity: 1, unitCostCents: 0, totalCostCents: 0 },
        ],
      }],
    ]);
    const result = calculateOrderPackaging(
      [{ productId: 'combo-1', quantity: 2 }, { productId: 'p-carne', quantity: 3 }],
      RULES,
      { 'ing-doce': { costCents: 150 } },
      productsMap,
    );
    expect(result.totalPackagingCostCents).toBe(370);
    expect(result.breakdown).toEqual([
      expect.objectContaining({ ruleId: 'salg-g', quantity: 1, totalCostCents: 220 }),
      expect.objectContaining({ ruleId: 'doce-p', quantity: 1, totalCostCents: 150 }),
    ]);
  });
});
