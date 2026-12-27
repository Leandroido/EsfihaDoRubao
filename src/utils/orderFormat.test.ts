import { describe, expect, it } from 'vitest';
import { formatAddressLine, formatItemsSummary, groupOrderItemsByCategory } from './orderFormat';

describe('orderFormat utils', () => {
  it('formata endereço completo omitindo complemento vazio', () => {
    expect(
      formatAddressLine({ street: 'Rua das Flores', number: '123', neighborhood: 'Centro', complement: 'Apto 4' }),
    ).toBe('Rua das Flores, 123 - Centro - Apto 4');
    expect(
      formatAddressLine({ street: 'Av. Brasil', number: '50', neighborhood: 'Jardim', complement: '' }),
    ).toBe('Av. Brasil, 50 - Jardim');
  });

  it('resume itens em uma linha legível', () => {
    expect(
      formatItemsSummary([
        { productId: '1', productName: 'Carne', unitPriceCents: 600, quantity: 3, notes: '' },
        { productId: '2', productName: 'Queijo', unitPriceCents: 650, quantity: 2, notes: '' },
      ]),
    ).toBe('3x Carne, 2x Queijo');
  });

  it('agrupa itens por categoria respeitando a ordem padrão e produtos ausentes', () => {
    const items = [
      { productId: 'b1', productName: 'Guaraná', unitPriceCents: 700, quantity: 1, notes: '' },
      { productId: 's1', productName: 'Carne', unitPriceCents: 600, quantity: 2, notes: '' },
      { productId: 'x1', productName: 'Item Antigo', unitPriceCents: 500, quantity: 1, notes: '' },
      { productId: 'd1', productName: 'Chocolate', unitPriceCents: 900, quantity: 1, notes: '' },
      { productId: 's2', productName: 'Queijo', unitPriceCents: 650, quantity: 3, notes: '' },
    ];
    const products = [
      { id: 'b1', category: 'bebida' as const },
      { id: 's1', category: 'esfiha_salgada' as const },
      { id: 'd1', category: 'esfiha_doce' as const },
      { id: 's2', category: 'esfiha_salgada' as const },
    ];

    const groups = groupOrderItemsByCategory(items, products);
    expect(groups.map((g) => g.category)).toEqual(['esfiha_salgada', 'esfiha_doce', 'bebida', 'outros']);
    expect(groups[0].items.map((i) => i.productName)).toEqual(['Carne', 'Queijo']);
    expect(groups[1].items.map((i) => i.productName)).toEqual(['Chocolate']);
    expect(groups[2].items.map((i) => i.productName)).toEqual(['Guaraná']);
    expect(groups[3].items.map((i) => i.productName)).toEqual(['Item Antigo']);
  });

  it('retorna lista única quando o catálogo não é informado ou está vazio', () => {
    const items = [
      { productId: '1', productName: 'Carne', unitPriceCents: 600, quantity: 1, notes: '' },
      { productId: '2', productName: 'Guaraná', unitPriceCents: 700, quantity: 1, notes: '' },
    ];
    expect(groupOrderItemsByCategory(items, [])).toEqual([{ category: 'outros', items }]);
    expect(groupOrderItemsByCategory([], [])).toEqual([]);
  });
});
