import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/catalog';
import {
  buildCategoryProductCodes,
  formatCategoryCode,
  getCategoryCodeRangeLabel,
  normalizeProductCode,
  suggestNextProductCodeForCategory,
} from './productCodeRanges';

const PRODUCTS: Product[] = [
  { id: 's1', code: '001', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 's2', code: '10', name: 'Esfiha Queijo', category: 'esfiha_salgada', priceCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'd1', code: '100', name: 'Esfiha Chocolate', category: 'esfiha_doce', priceCents: 900, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'b1', code: '101', name: 'Coca-Cola', category: 'bebida', priceCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'c1', code: 'REF1', name: 'Combo Casal', category: 'combo', priceCents: 3000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'o1', name: 'Guardanapo Extra', category: 'outros', priceCents: 100, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('productCodeRanges', () => {
  it('formata códigos com 3 dígitos e exibe rótulos de faixa por categoria', () => {
    expect(formatCategoryCode(1)).toBe('001');
    expect(formatCategoryCode(42)).toBe('042');
    expect(formatCategoryCode(100)).toBe('100');
    expect(getCategoryCodeRangeLabel('esfiha_salgada')).toBe('001–099');
    expect(getCategoryCodeRangeLabel('esfiha_doce')).toBe('100–199');
    expect(getCategoryCodeRangeLabel('bebida')).toBe('200–299');
    expect(getCategoryCodeRangeLabel('combo')).toBe('300–399');
    expect(getCategoryCodeRangeLabel('outros')).toBe('400–499');
    expect(normalizeProductCode('  esf-01 ')).toBe('ESF-01');
  });

  it('sugere o próximo código livre na centena da categoria evitando colisões com códigos de outras categorias', () => {
    expect(suggestNextProductCodeForCategory([], 'esfiha_salgada')).toBe('001');
    expect(suggestNextProductCodeForCategory([], 'esfiha_doce')).toBe('100');
    expect(suggestNextProductCodeForCategory([], 'bebida')).toBe('200');
    expect(suggestNextProductCodeForCategory([], 'combo')).toBe('300');
    expect(suggestNextProductCodeForCategory([], 'outros')).toBe('400');

    expect(suggestNextProductCodeForCategory(PRODUCTS, 'esfiha_salgada')).toBe('011');
    expect(suggestNextProductCodeForCategory(PRODUCTS, 'esfiha_salgada', ['011', '012'])).toBe('013');
    // 101 está em uso por uma bebida (b1), então próxima esfiha doce pula para 102
    expect(suggestNextProductCodeForCategory(PRODUCTS, 'esfiha_doce')).toBe('102');
    // Nenhuma bebida usa 200..299 ainda
    expect(suggestNextProductCodeForCategory(PRODUCTS, 'bebida')).toBe('200');
  });

  it('reaproveita lacuna quando a centena atinge o teto', () => {
    const fullExceptGap: Product[] = [
      { id: 'x1', code: '001', name: 'A', category: 'esfiha_salgada', priceCents: 100, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'x2', code: '099', name: 'Z', category: 'esfiha_salgada', priceCents: 100, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    expect(suggestNextProductCodeForCategory(fullExceptGap, 'esfiha_salgada')).toBe('002');
  });

  it('gera atribuições sequenciais por categoria apenas para produtos que mudaram de código', () => {
    const assignments = buildCategoryProductCodes(PRODUCTS);
    expect(assignments).toEqual([
      { id: 's2', code: '002' },
      { id: 'b1', code: '200' },
      { id: 'c1', code: '300' },
      { id: 'o1', code: '400' },
    ]);
  });
});
