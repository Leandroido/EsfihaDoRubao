import { describe, expect, it } from 'vitest';
import type { OrderItem } from '@/src/types/order';
import {
  buildOrderTotals,
  calculateAppDiscountCents,
  calculateAppSaleTotalCents,
  calculateChangeCents,
  calculateItemSubtotalCents,
  calculateItemsSubtotalCents,
  calculateOrderTotalCents,
} from './orderMath';

const SAMPLE_ITEMS: OrderItem[] = [
  { productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 4, notes: '' },
  { productId: 'p2', productName: 'Refrigerante Lata', unitPriceCents: 700, quantity: 2, notes: 'bem gelado' },
];

describe('orderMath utils', () => {
  it('calcula subtotal por item e subtotal geral corretamente', () => {
    expect(calculateItemSubtotalCents(SAMPLE_ITEMS[0])).toBe(2600);
    expect(calculateItemSubtotalCents({ unitPriceCents: -100, quantity: 2 })).toBe(0);
    expect(calculateItemsSubtotalCents(SAMPLE_ITEMS)).toBe(4000);
    expect(calculateItemsSubtotalCents([])).toBe(0);
  });

  it('soma subtotal com taxa de entrega', () => {
    expect(calculateOrderTotalCents(4000, 800)).toBe(4800);
    expect(calculateOrderTotalCents(4000, 0)).toBe(4000);
    expect(calculateOrderTotalCents(4000, -500)).toBe(4000);
  });

  it('calcula troco apenas para dinheiro e quando valor é maior que o total', () => {
    expect(calculateChangeCents('dinheiro', 4800, 10000)).toBe(5200);
    expect(calculateChangeCents('dinheiro', 4800, 4800)).toBe(0);
    expect(calculateChangeCents('dinheiro', 4800, 4000)).toBe(0);
    expect(calculateChangeCents('dinheiro', 4800, null)).toBe(0);
    expect(calculateChangeCents('pix', 4800, 10000)).toBe(0);
    expect(calculateChangeCents('cartao_credito', 4800, 10000)).toBe(0);
  });

  it('retorna todos os totais consolidados com e sem desconto', () => {
    expect(buildOrderTotals(SAMPLE_ITEMS, 800, 'dinheiro', 5000)).toEqual({
      subtotalCents: 4000,
      deliveryFeeCents: 800,
      discountCents: 0,
      totalCents: 4800,
      changeDueCents: 200,
    });
    expect(buildOrderTotals(SAMPLE_ITEMS, 800, 'dinheiro', 5000, 1000)).toEqual({
      subtotalCents: 4000,
      deliveryFeeCents: 800,
      discountCents: 1000,
      totalCents: 3800,
      changeDueCents: 1200,
    });
    expect(calculateOrderTotalCents(1000, 0, 5000)).toBe(0);
  });

  it('calcula total como repasse e desconto como (subtotal + taxa) - repasse para apps 99/iFood', () => {
    expect(calculateAppSaleTotalCents(4200)).toBe(4200);
    expect(calculateAppSaleTotalCents(0)).toBe(0);
    expect(calculateAppDiscountCents(800, 500, 1200)).toBe(100);
    expect(calculateAppDiscountCents(4000, 800, 4200)).toBe(600);
    expect(calculateAppDiscountCents(4000, 800, 6000)).toBe(-1200);
    expect(buildOrderTotals(SAMPLE_ITEMS, 800, 'pix', null, -1200, true)).toEqual({
      subtotalCents: 4000,
      deliveryFeeCents: 800,
      discountCents: -1200,
      totalCents: 6000,
      changeDueCents: 0,
    });
  });
});
