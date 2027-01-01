import { describe, expect, it } from 'vitest';
import { buildOrderPayload, mapFirestoreDocToOrder } from './orderMapper';

describe('orderMapper', () => {
  it('monta payload sanitizado com snapshot de preço e troco correto', () => {
    const payload = buildOrderPayload(
      'u1',
      {
        fulfillmentType: 'delivery',
        items: [{ productId: 'p1', productName: ' Carne ', unitPriceCents: 650, quantity: 2, notes: ' sem cebola ' }],
        customerName: ' Ana ',
        customerPhone: '',
        address: { street: ' Rua A ', number: '10', neighborhood: ' Centro ', complement: '' },
        deliveryFeeCents: 500,
        paymentMethod: 'dinheiro',
        changeForCents: 2000,
        notes: ' rapido ',
      },
      new Date(2026, 11, 21, 19, 30, 5),
    );
    expect(payload.orderNumber).toBe('1930-05');
    expect(payload.subtotalCents).toBe(1300);
    expect(payload.totalCents).toBe(1800);
    expect(payload.changeDueCents).toBe(200);
    expect(payload.items[0].productName).toBe('Carne');
    expect(payload.items[0].notes).toBe('sem cebola');
  });

  it('mapeia documento do Firestore para tipo Order', () => {
    const order = mapFirestoreDocToOrder(
      'ord-1',
      { orderNumber: '1930-05', status: 'em_preparo', totalCents: 1800, items: [], address: { street: 'R', number: '1', neighborhood: 'C', complement: '' }, paymentMethod: 'pix', ownerId: 'u1' },
      '2026-12-21',
      () => '2026-12-21T22:30:05.000Z',
    );
    expect(order.id).toBe('ord-1');
    expect(order.operationDate).toBe('2026-12-21');
    expect(order.changeForCents).toBeNull();
    expect(order.fulfillmentType).toBe('delivery');
    expect(order.channel).toBe('loja');

    const ifoodOrder = mapFirestoreDocToOrder(
      'ord-2',
      { orderNumber: '1935-01', status: 'em_preparo', channel: 'ifood', totalCents: 1800, items: [], address: { street: 'R', number: '1', neighborhood: 'C', complement: '' }, paymentMethod: 'pix', ownerId: 'u1' },
      '2026-12-21',
      () => '2026-12-21T22:35:01.000Z',
    );
    expect(ifoodOrder.channel).toBe('ifood');
  });

  it('zera taxa e limpa endereço ao montar payload de retirada', () => {
    const payload = buildOrderPayload(
      'u1',
      {
        fulfillmentType: 'retirada',
        items: [{ productId: 'p1', productName: 'Queijo', unitPriceCents: 700, quantity: 2, notes: '' }],
        customerName: 'Lucas',
        customerPhone: '',
        address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
        deliveryFeeCents: 900,
        paymentMethod: 'pix',
        changeForCents: null,
        notes: '',
      },
      new Date(2026, 11, 21, 20, 0, 0),
    );
    expect(payload.fulfillmentType).toBe('retirada');
    expect(payload.deliveryFeeCents).toBe(0);
    expect(payload.totalCents).toBe(1400);
    expect(payload.address).toEqual({ street: '', number: '', neighborhood: '', complement: '' });
  });

  it('preserva item brinde (0 centavos) e desconto no total ao montar payload', () => {
    const payload = buildOrderPayload(
      'u1',
      {
        fulfillmentType: 'retirada',
        items: [
          { productId: 'p1', productName: 'Carne', unitPriceCents: 650, quantity: 2, notes: '' },
          { productId: 'p2', productName: 'Esfiha Doce', unitPriceCents: 0, originalUnitPriceCents: 900, isGift: true, quantity: 1, notes: '' },
        ],
        customerName: 'Pedro',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        discountCents: 300,
        paymentMethod: 'pix',
        changeForCents: null,
        notes: '',
      },
      new Date(2026, 11, 21, 20, 10, 0),
    );
    expect(payload.items[1]).toEqual({ productId: 'p2', productName: 'Esfiha Doce', unitPriceCents: 0, isGift: true, quantity: 1, notes: '' });
    expect(payload.subtotalCents).toBe(1300);
    expect(payload.discountCents).toBe(300);
    expect(payload.totalCents).toBe(1000);
  });

  it('normaliza campos opcionais ausentes em pedidos legados ao mapear e gerar payload', () => {
    const legacy = mapFirestoreDocToOrder(
      'ord-leg',
      { orderNumber: '1800-00', status: 'em_preparo', items: [{ productName: 'Esfiha', unitPriceCents: 650, quantity: 1 }], totalCents: 650, paymentMethod: 'pix', ownerId: 'u1' },
      '2026-12-21',
      () => '2026-12-21T21:00:00.000Z',
    );
    expect(legacy.items[0]).toMatchObject({ productId: '', productName: 'Esfiha', notes: '' });
    expect(legacy.address).toEqual({ street: '', number: '', neighborhood: '', complement: '' });
    expect(legacy.notes).toBe('');

    const payload = buildOrderPayload('u1', {
      fulfillmentType: 'delivery',
      items: [{ productId: undefined as unknown as string, productName: 'Esfiha', unitPriceCents: 650, quantity: 1, notes: undefined as unknown as string }],
      customerName: 'Pedro',
      customerPhone: '',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: undefined as unknown as string },
      deliveryFeeCents: 500,
      paymentMethod: 'pix',
      changeForCents: null,
      notes: undefined as unknown as string,
    });
    expect(payload.items[0].productId).toBe('');
    expect(payload.items[0].notes).toBe('');
    expect(payload.address.complement).toBe('');
    expect(payload.notes).toBe('');
  });

  it('usa repasse como total e calcula desconto como (subtotal + taxa) - repasse em 99/iFood', () => {
    const base = {
      fulfillmentType: 'delivery' as const,
      items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 1000, quantity: 2, notes: '' }],
      customerName: 'Ana',
      customerPhone: '',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
      paymentMethod: 'pix' as const,
      changeForCents: null,
      notes: '',
    };
    const lower = buildOrderPayload('u1', { ...base, channel: '99', appNetProfitCents: 2100, appCustomerPaidCents: 2750, changeForCents: 5000 });
    expect(lower.discountCents).toBe(400);
    expect(lower.totalCents).toBe(2100);
    expect(lower.appNetProfitCents).toBe(2100);
    expect(lower.appCustomerPaidCents).toBe(2750);
    expect(lower.paymentMethod).toBe('99');
    expect(lower.changeForCents).toBeNull();

    const higher = buildOrderPayload('u1', { ...base, channel: 'ifood', appNetProfitCents: 3400 });
    expect(higher.discountCents).toBe(-900);
    expect(higher.totalCents).toBe(3400);
    expect(higher.appNetProfitCents).toBe(3400);
    expect(higher.paymentMethod).toBe('ifood');

    const mapped = mapFirestoreDocToOrder(
      'ord-app',
      { orderNumber: '1935-02', status: 'em_preparo', channel: '99', appNetProfitCents: 2100, appCustomerPaidCents: 2750, totalCents: 2100, items: [], address: { street: 'R', number: '1', neighborhood: 'C', complement: '' }, paymentMethod: '99', ownerId: 'u1' },
      '2026-12-21',
      () => '2026-12-21T22:35:02.000Z',
    );
    expect(mapped.appCustomerPaidCents).toBe(2750);
  });

  it('mapeia completedAt quando presente e retorna null quando ausente', () => {
    const withDone = mapFirestoreDocToOrder(
      'ord-done',
      { orderNumber: '1940-00', status: 'concluido', totalCents: 1000, items: [], address: { street: '', number: '', neighborhood: '', complement: '' }, paymentMethod: 'pix', ownerId: 'u1', completedAt: 'ts-done' },
      '2026-12-21',
      (v) => (v === 'ts-done' ? '2026-12-21T22:55:00.000Z' : '2026-12-21T22:40:00.000Z'),
    );
    expect(withDone.completedAt).toBe('2026-12-21T22:55:00.000Z');

    const withoutDone = mapFirestoreDocToOrder(
      'ord-open',
      { orderNumber: '1945-00', status: 'em_preparo', totalCents: 1000, items: [], address: { street: '', number: '', neighborhood: '', complement: '' }, paymentMethod: 'pix', ownerId: 'u1' },
      '2026-12-21',
      () => '2026-12-21T22:45:00.000Z',
    );
    expect(withoutDone.completedAt).toBeNull();
  });

  it('usa operationDate do turno informado mesmo quando o relógio local já virou meia-noite', () => {
    const afterMidnight = new Date(2027, 0, 1, 0, 45, 10);
    const payload = buildOrderPayload(
      'u1',
      {
        fulfillmentType: 'retirada',
        items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 650, quantity: 1, notes: '' }],
        customerName: 'Ana',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        paymentMethod: 'pix',
        changeForCents: null,
        notes: '',
        operationDate: '2026-12-31',
      },
      afterMidnight,
    );
    expect(payload.operationDate).toBe('2026-12-31');

    const fallback = buildOrderPayload(
      'u1',
      {
        fulfillmentType: 'retirada',
        items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 650, quantity: 1, notes: '' }],
        customerName: 'Ana',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        paymentMethod: 'pix',
        changeForCents: null,
        notes: '',
        operationDate: 'invalida',
      },
      afterMidnight,
    );
    expect(fallback.operationDate).toBe('2027-01-01');
  });

  it('preserva e sanitiza packagingCostCents e packagingBreakdown ao montar payload e mapear documento', () => {
    const breakdown = [
      { ruleId: 'pkg-m', category: 'esfiha_salgada' as const, name: 'Caixa M', maxUnits: 8, quantity: 2, unitCostCents: 130, totalCostCents: 260 },
    ];
    const payload = buildOrderPayload('u1', {
      fulfillmentType: 'retirada',
      items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 650, quantity: 10, notes: '' }],
      customerName: 'Ana',
      customerPhone: '',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      deliveryFeeCents: 0,
      paymentMethod: 'pix',
      changeForCents: null,
      notes: '',
      packagingCostCents: 260,
      packagingBreakdown: breakdown,
    });
    expect(payload.packagingCostCents).toBe(260);
    expect(payload.packagingBreakdown).toEqual(breakdown);

    const mapped = mapFirestoreDocToOrder(
      'ord-pkg',
      { orderNumber: '001', status: 'em_preparo', totalCents: 6500, items: [], address: { street: '', number: '', neighborhood: '', complement: '' }, paymentMethod: 'pix', ownerId: 'u1', packagingCostCents: 260, packagingBreakdown: breakdown },
      '2026-12-21',
      () => '2026-12-21T22:00:00.000Z',
    );
    expect(mapped.packagingCostCents).toBe(260);
    expect(mapped.packagingBreakdown).toEqual(breakdown);
  });
});
