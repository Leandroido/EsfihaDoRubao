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

  it('normaliza pedidos 99/iFood com total igual ao repasse e suporta dinheiro na entrega', () => {
    const appPrepaid = sanitizeOrderRecord({
      channel: 'ifood',
      fulfillmentType: 'delivery',
      items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 1000, quantity: 2, notes: '' }],
      deliveryFeeCents: 500,
      appNetProfitCents: 3400,
      appCustomerPaidCents: 3690,
      paymentMethod: 'pix',
      changeForCents: 5000,
    }, 'u1');

    expect(appPrepaid?.payload.paymentMethod).toBe('ifood');
    expect(appPrepaid?.payload.changeForCents).toBeNull();
    expect(appPrepaid?.payload.discountCents).toBe(-900);
    expect(appPrepaid?.payload.totalCents).toBe(3400);
    expect(appPrepaid?.payload.appNetProfitCents).toBe(3400);
    expect(appPrepaid?.payload.appCustomerPaidCents).toBe(3690);

    const appCash = sanitizeOrderRecord({
      channel: 'ifood',
      fulfillmentType: 'delivery',
      items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 1000, quantity: 2, notes: '' }],
      deliveryFeeCents: 500,
      appNetProfitCents: 3400,
      appCustomerPaidCents: 3690,
      paymentMethod: 'dinheiro',
      changeForCents: 5000,
    }, 'u1');

    expect(appCash?.payload.paymentMethod).toBe('dinheiro');
    expect(appCash?.payload.totalCents).toBe(3400);
    expect(appCash?.payload.appCustomerPaidCents).toBe(3690);
    expect(appCash?.payload.changeForCents).toBe(5000);
    expect(appCash?.payload.changeDueCents).toBe(1310);
  });

  it('preserva vínculo de motoboy apenas para delivery não cancelado', () => {
    const items = [{ productId: 'p1', productName: 'Carne', unitPriceCents: 1000, quantity: 1, notes: '' }];

    const delivery = sanitizeOrderRecord({
      fulfillmentType: 'delivery',
      status: 'concluido',
      items,
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
    }, 'u1');
    expect(delivery?.motoboy).toEqual({ motoboyExpenseTypeId: 'm1', motoboyName: 'João' });

    const pickup = sanitizeOrderRecord({
      fulfillmentType: 'retirada',
      status: 'concluido',
      items,
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
    }, 'u1');
    expect(pickup?.motoboy).toBeUndefined();

    const canceled = sanitizeOrderRecord({
      fulfillmentType: 'delivery',
      status: 'cancelado',
      items,
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
    }, 'u1');
    expect(canceled?.motoboy).toBeUndefined();
  });

  it('preserva completedAtIso válido apenas para pedidos concluídos', () => {
    const items = [{ productId: 'p1', productName: 'Carne', unitPriceCents: 1000, quantity: 1, notes: '' }];

    const done = sanitizeOrderRecord({
      fulfillmentType: 'retirada',
      status: 'concluido',
      items,
      completedAt: '2026-12-20T22:15:00.000Z',
    }, 'u1');
    expect(done?.completedAtIso).toBe('2026-12-20T22:15:00.000Z');

    const invalid = sanitizeOrderRecord({
      fulfillmentType: 'retirada',
      status: 'concluido',
      items,
      completedAt: 'data-invalida',
    }, 'u1');
    expect(invalid?.completedAtIso).toBeUndefined();

    const prep = sanitizeOrderRecord({
      fulfillmentType: 'retirada',
      status: 'em_preparo',
      items,
      completedAt: '2026-12-20T22:15:00.000Z',
    }, 'u1');
    expect(prep?.completedAtIso).toBeUndefined();
  });
});
