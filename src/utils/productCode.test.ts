import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/catalog';
import {
  filterAndSortProductsByQuery,
  hasDuplicateProductCode,
  normalizeProductCode,
  suggestNextProductCode,
} from './productCode';

const SAMPLE_PRODUCTS: Product[] = [
  { id: 'p1', code: '1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p2', code: '10', name: 'Esfiha Queijo', category: 'esfiha_salgada', priceCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p3', code: 'REF01', name: 'Refrigerante Lata 1', category: 'bebida', priceCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p4', name: 'Esfiha Doce', category: 'esfiha_doce', priceCents: 900, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('productCode', () => {
  it('normaliza códigos removendo espaços e convertendo para maiúsculas', () => {
    expect(normalizeProductCode('  esf-01 ')).toBe('ESF-01');
    expect(normalizeProductCode(undefined)).toBe('');
  });

  it('sugere o próximo código numérico sequencial por categoria sem repetir códigos reservados', () => {
    expect(suggestNextProductCode([])).toBe('001');
    expect(suggestNextProductCode(SAMPLE_PRODUCTS, 'esfiha_salgada')).toBe('011');
    expect(suggestNextProductCode(SAMPLE_PRODUCTS, 'esfiha_salgada', ['011', '012'])).toBe('013');
    expect(suggestNextProductCode(SAMPLE_PRODUCTS, 'esfiha_doce')).toBe('100');
  });

  it('detecta código duplicado ignorando o próprio produto em edição', () => {
    expect(hasDuplicateProductCode(SAMPLE_PRODUCTS, 'ref01')).toBe(true);
    expect(hasDuplicateProductCode(SAMPLE_PRODUCTS, 'ref01', 'p3')).toBe(false);
    expect(hasDuplicateProductCode(SAMPLE_PRODUCTS, '')).toBe(false);
  });

  it('filtra por código ou nome priorizando código exato e prefixo', () => {
    const byExact = filterAndSortProductsByQuery(SAMPLE_PRODUCTS, '1');
    expect(byExact.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);

    const byAlphaCode = filterAndSortProductsByQuery(SAMPLE_PRODUCTS, 'ref');
    expect(byAlphaCode.map((p) => p.id)).toEqual(['p3']);

    const byName = filterAndSortProductsByQuery(SAMPLE_PRODUCTS, 'doce');
    expect(byName.map((p) => p.id)).toEqual(['p4']);
  });

  it('ordena nomes priorizando onde a palavra aparece antes', () => {
    const items: Product[] = [
      { id: 'q1', name: 'Calabresa com Queijo', category: 'esfiha_salgada', priceCents: 750, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'q2', name: 'Requeijão', category: 'esfiha_salgada', priceCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'q3', name: 'Bacon Queijo', category: 'esfiha_salgada', priceCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'q4', name: 'Queijo com Milho', category: 'esfiha_salgada', priceCents: 750, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'q5', name: 'Queijo', category: 'esfiha_salgada', priceCents: 650, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    const result = filterAndSortProductsByQuery(items, 'quei');
    expect(result.map((p) => p.name)).toEqual([
      'Queijo',
      'Queijo com Milho',
      'Bacon Queijo',
      'Calabresa com Queijo',
      'Requeijão',
    ]);
  });
});
