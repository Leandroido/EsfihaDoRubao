import { describe, expect, it } from 'vitest';
import { sanitizeOrderRecord } from './backupOrderSanitizer';

describe('backupOrderSanitizer', () => {
  it('recalcula totais, troco em dinheiro e remove campos extras dos itens', () => {
    const result = sanitizeOrderRecord({
      orderNumber: '#010',
      operationDate: '2026-12-20',
      status: 'concluido',
      fulfillmentType: 'delivery',
      items: [{
        productId: 'p1',
        productName: 'Esfiha Carne',
        unitPriceCents: 600,
        originalUnitPriceCents: 700,
        quantity: 2,
        notes: 'sem cebola',
        isGift: false,
      }],
      customerName: 'Ana',
      customerPhone: '12999990000',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
      discountCents: 100,
      paymentMethod: 'dinheiro',
      changeForCents: 2000,
      notes: 'Tocar campainha',
    }, 'owner-1');

    expect(result?.targetStatus).toBe('concluido');
    expect(result?.payload.status).toBe('em_preparo');
    expect(result?.payload.subtotalCents).toBe(1200);
    expect(result?.payload.totalCents).toBe(1600);
    expect(result?.payload.changeDueCents).toBe(400);
    expect((result?.payload.items as Record<string, unknown>[])[0]).not.toHaveProperty('originalUnitPriceCents');
  });

  it('zera taxa de entrega para retirada e rejeita pedido sem itens', () => {
    expect(sanitizeOrderRecord({ items: [] }, 'u1')).toBeNull();

    const pickup = sanitizeOrderRecord({
      fulfillmentType: 'retirada',
      items: [{ productId: 'p1', productName: 'Refri', unitPriceCents: 800, quantity: 1, notes: '' }],
      deliveryFeeCents: 700,
      paymentMethod: 'pix',
      changeForCents: 5000,
    }, 'u1');

    expect(pickup?.payload.deliveryFeeCents).toBe(0);
    expect(pickup?.payload.totalCents).toBe(800);
    expect(pickup?.payload.changeForCents).toBeNull();
    expect(pickup?.payload.changeDueCents).toBe(0);
  });
});
