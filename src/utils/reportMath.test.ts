import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import { buildSalesPeriodReport } from './reportMath';

const PRODUCTS: Product[] = [
  {
    id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, costCents: 250,
    ingredients: [{ ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 5, totalCostCents: 250 }],
    active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
  },
  {
    id: 'p2', name: 'Refrigerante Lata', category: 'bebida', priceCents: 700, costCents: 0,
    ingredients: [], active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
  },
];

const BASE_ORDER: Omit<Order, 'id' | 'orderNumber' | 'operationDate' | 'status'> = {
  fulfillmentType: 'delivery',
  items: [
    { productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: '' },
    { productId: 'p2', productName: 'Refrigerante Lata', unitPriceCents: 700, quantity: 1, notes: '' },
  ],
  customerName: 'Ana', customerPhone: '', address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
  subtotalCents: 2000, deliveryFeeCents: 500, totalCents: 2500, paymentMethod: 'pix', changeForCents: null, changeDueCents: 0,
  notes: '', ownerId: 'u1', createdAt: '2026-12-20T18:00:00.000Z', updatedAt: '2026-12-20T18:00:00.000Z',
};

describe('reportMath', () => {
  it('agrega vendas, custo de ingredientes, lucro, dias e ranking de itens ignorando cancelados', () => {
    const orders: Order[] = [
      { ...BASE_ORDER, id: 'o1', orderNumber: '1800-01', operationDate: '2026-12-20', status: 'concluido' },
      { ...BASE_ORDER, id: 'o2', orderNumber: '1900-01', operationDate: '2026-12-21', status: 'em_preparo', fulfillmentType: 'retirada', deliveryFeeCents: 0, totalCents: 2000, paymentMethod: 'dinheiro' },
      { ...BASE_ORDER, id: 'o3', orderNumber: '2000-01', operationDate: '2026-12-21', status: 'cancelado' },
    ];

    const report = buildSalesPeriodReport(orders, PRODUCTS, '2026-12-20', '2026-12-21');

    expect(report.ordersCount).toBe(2);
    expect(report.canceledCount).toBe(1);
    expect(report.deliveryCount).toBe(1);
    expect(report.pickupCount).toBe(1);
    expect(report.totalRevenueCents).toBe(4500);
    expect(report.itemsRevenueCents).toBe(4000);
    expect(report.deliveryFeeCents).toBe(500);
    expect(report.totalCostCents).toBe(1000);
    expect(report.totalProfitCents).toBe(1600);
    expect(report.itemsWithCostQty).toBe(4);
    expect(report.totalItemsQty).toBe(6);
    expect(report.paymentTotals.pix).toBe(2500);
    expect(report.paymentTotals.dinheiro).toBe(2000);
    expect(report.dailyRows[0].dateIso).toBe('2026-12-21');
    expect(report.soldItems[0]).toMatchObject({ productName: 'Esfiha Carne', quantity: 4, revenueCents: 2600, costCents: 1000, profitCents: 1600, hasCost: true });
    expect(report.soldItems[1]).toMatchObject({ productName: 'Refrigerante Lata', quantity: 2, revenueCents: 1400, costCents: null, profitCents: null, hasCost: false });
  });

  it('rateia o desconto proporcionalmente apenas sobre os itens com custo cadastrado', () => {
    const order: Order = {
      ...BASE_ORDER,
      id: 'o-disc',
      orderNumber: '2100-01',
      operationDate: '2026-12-20',
      status: 'concluido',
      items: [
        { productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 1000, quantity: 1, notes: '' }, // receita 1000, custo 250, lucro cheio 750
        { productId: 'p2', productName: 'Refrigerante Lata', unitPriceCents: 1000, quantity: 1, notes: '' }, // receita 1000, sem custo
      ],
      subtotalCents: 2000,
      discountCents: 400, // 50% (200) pertence ao item com custo
      deliveryFeeCents: 0,
      totalCents: 1600,
    };

    const report = buildSalesPeriodReport([order], PRODUCTS, '2026-12-20', '2026-12-20');
    expect(report.totalDiscountCents).toBe(400);
    expect(report.itemsRevenueCents + report.deliveryFeeCents - report.totalDiscountCents).toBe(report.totalRevenueCents);
    expect(report.totalCostCents).toBe(250);
    expect(report.totalProfitCents).toBe(550);
  });

  it('soma acréscimo (desconto negativo) de pedidos 99/iFood no lucro e mantém fechamento', () => {
    const order: Order = {
      ...BASE_ORDER,
      id: 'o-app-plus',
      orderNumber: '2110-01',
      operationDate: '2026-12-20',
      status: 'concluido',
      channel: '99',
      items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 1000, quantity: 2, notes: '' }],
      subtotalCents: 2000,
      discountCents: -300,
      appNetProfitCents: 2300,
      deliveryFeeCents: 0,
      totalCents: 2300,
    };

    const report = buildSalesPeriodReport([order], PRODUCTS, '2026-12-20', '2026-12-20');
    expect(report.totalDiscountCents).toBe(-300);
    expect(report.itemsRevenueCents + report.deliveryFeeCents - report.totalDiscountCents).toBe(report.totalRevenueCents);
    expect(report.totalProfitCents).toBe(1800);
  });

  it('calcula tempo médio real de preparo e entrega ignorando pedidos sem timestamps', () => {
    const orders: Order[] = [
      { ...BASE_ORDER, id: 't1', orderNumber: '001', operationDate: '2026-12-20', status: 'concluido', createdAt: '2026-12-20T18:00:00.000Z', readyAt: '2026-12-20T18:20:00.000Z', dispatchedAt: '2026-12-20T18:22:00.000Z', deliveredAt: '2026-12-20T18:36:00.000Z' },
      { ...BASE_ORDER, id: 't2', orderNumber: '002', operationDate: '2026-12-20', status: 'concluido', createdAt: '2026-12-20T19:00:00.000Z', readyAt: '2026-12-20T19:10:00.000Z', dispatchedAt: '2026-12-20T19:12:00.000Z', deliveredAt: '2026-12-20T19:30:00.000Z' },
      { ...BASE_ORDER, id: 't3', orderNumber: '003', operationDate: '2026-12-20', status: 'concluido' },
    ];
    const report = buildSalesPeriodReport(orders, PRODUCTS, '2026-12-20', '2026-12-20');
    expect(report.averagePrepMinutes).toBe(15);
    expect(report.prepSamplesCount).toBe(2);
    expect(report.averageDeliveryMinutes).toBe(16);
    expect(report.deliverySamplesCount).toBe(2);

    const empty = buildSalesPeriodReport([orders[2]], PRODUCTS, '2026-12-20', '2026-12-20');
    expect(empty.averagePrepMinutes).toBeNull();
    expect(empty.averageDeliveryMinutes).toBeNull();
  });

  it('mantém faturamento líquido (totalCents/appNetProfitCents) sem duplicar dinheiro recebido na entrega em pedidos de app', () => {
    const appCashOrder: Order = {
      ...BASE_ORDER,
      id: 'o-app-cash',
      orderNumber: '2200-01',
      operationDate: '2026-12-20',
      status: 'concluido',
      channel: 'ifood',
      paymentMethod: 'dinheiro',
      subtotalCents: 3000,
      deliveryFeeCents: 500,
      discountCents: 500,
      appNetProfitCents: 3000,
      appCustomerPaidCents: 4500,
      totalCents: 3000,
      changeForCents: 5000,
      changeDueCents: 500,
    };
    const report = buildSalesPeriodReport([appCashOrder], PRODUCTS, '2026-12-20', '2026-12-20');
    expect(report.totalRevenueCents).toBe(3000);
    expect(report.paymentTotals.dinheiro).toBe(3000);
    expect(report.paymentTotals.ifood).toBe(0);
    expect(report.dailyRows[0].revenueCents).toBe(3000);
  });

  it('inclui packagingCostCents no CMV, abate do lucro e consolida consumo de embalagens do período', () => {
    const orders: Order[] = [
      {
        ...BASE_ORDER, id: 'o-pkg-1', orderNumber: '001', operationDate: '2026-12-20', status: 'concluido',
        packagingCostCents: 220,
        packagingBreakdown: [
          { ruleId: 'pkg-p', category: 'esfiha_salgada', name: 'Caixa P', maxUnits: 4, quantity: 1, unitCostCents: 80, totalCostCents: 80 },
          { ruleId: 'pkg-m', category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 8, quantity: 1, unitCostCents: 140, totalCostCents: 140 },
        ],
      },
      {
        ...BASE_ORDER, id: 'o-pkg-2', orderNumber: '002', operationDate: '2026-12-20', status: 'concluido',
        packagingBreakdown: [
          { ruleId: 'pkg-p', category: 'esfiha_salgada', name: 'Caixa P', maxUnits: 4, quantity: 2, unitCostCents: 80, totalCostCents: 160 },
        ],
      },
    ];
    const report = buildSalesPeriodReport(orders, PRODUCTS, '2026-12-20', '2026-12-20');
    expect(report.totalCostCents).toBe(1000);
    expect(report.totalPackagingCostCents).toBe(380);
    expect(report.totalCmvCents).toBe(1380);
    expect(report.totalProfitCents).toBe(1220);
    expect(report.dailyRows[0].packagingCostCents).toBe(380);
    expect(report.dailyRows[0].profitCents).toBe(1220);
    expect(report.packagingUsage).toEqual([
      { ruleId: 'pkg-p', name: 'Caixa P', category: 'esfiha_salgada', maxUnits: 4, quantity: 3, totalCostCents: 240 },
      { ruleId: 'pkg-m', name: 'Caixa M', category: 'esfiha_salgada', maxUnits: 8, quantity: 1, totalCostCents: 140 },
    ]);
  });
});
