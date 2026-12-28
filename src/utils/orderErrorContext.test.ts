import { describe, expect, it } from 'vitest';
import { buildOrderErrorContext } from './orderErrorContext';

describe('buildOrderErrorContext', () => {
  it('resume campos técnicos do pedido sem expor dados pessoais', () => {
    const ctx = buildOrderErrorContext(
      {
        orderNumber: '1046-24',
        operationDate: '2026-12-28',
        status: 'em_preparo',
        channel: '99',
        fulfillmentType: 'delivery',
        paymentMethod: '99',
        items: [{ productId: 'p1', productName: 'Esfiha', unitPriceCents: 1000, quantity: 2, isGift: false, notes: '' }],
        customerName: 'Cliente Secreto',
        customerPhone: '11999999999',
        address: { street: 'Rua X', number: '10', neighborhood: 'Centro', complement: 'Apto 2' },
        subtotalCents: 2000,
        deliveryFeeCents: 500,
        discountCents: 900,
        appNetProfitCents: 2100,
        appCustomerPaidCents: 2650,
        totalCents: 1600,
        changeForCents: null,
        changeDueCents: 0,
        notes: 'Sem cebola',
        ownerId: 'uid-1',
      },
      'uid-1',
    );

    expect(ctx.channel).toBe('99');
    expect(ctx.paymentMethod).toBe('99');
    expect(ctx.totalCents).toBe(1600);
    expect(ctx.appNetProfitCents).toBe(2100);
    expect(ctx.appCustomerPaidCents).toBe(2650);
    expect(ctx.ownerMatchesAuth).toBe(true);
    expect((ctx.addressDetail as Record<string, unknown>).streetLen).toBe(5);
    expect((ctx.firstItemDetail as Record<string, unknown>).qtyKind).toBe('int');
    expect(ctx.ruleChecks).toEqual({
      opDateOk: true, statusOk: true, channelOk: true, fulfillmentOk: true,
      itemOk: true, addrOk: true, totalsOk: true, appOk: true, ownerOk: true,
    });
    expect(JSON.stringify(ctx)).not.toContain('Cliente Secreto');
    expect(JSON.stringify(ctx)).not.toContain('11999999999');
    expect(JSON.stringify(ctx)).not.toContain('Rua X');
    expect(JSON.stringify(ctx)).not.toContain('Sem cebola');
  });
});
