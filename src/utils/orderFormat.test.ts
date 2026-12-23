import { describe, expect, it } from 'vitest';
import { formatAddressLine, formatItemsSummary } from './orderFormat';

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
});
