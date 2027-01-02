import { describe, expect, it } from 'vitest';
import type { Order } from '@/src/types/order';
import { buildChannelsAndPaymentsReport } from './channelsReportMath';

const makeOrder = (overrides: Partial<Order>): Order => ({
  id: 'o1',
  orderNumber: '1900-01',
  operationDate: '2026-12-21',
  status: 'concluido',
  fulfillmentType: 'delivery',
  items: [],
  customerName: 'Ana',
  customerPhone: '',
  address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
  subtotalCents: 3000,
  deliveryFeeCents: 500,
  totalCents: 3500,
  paymentMethod: 'pix',
  changeForCents: null,
  changeDueCents: 0,
  notes: '',
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

describe('buildChannelsAndPaymentsReport', () => {
  it('agrupa pedidos válidos por canal com bruto, descontos/repasses, líquido e ticket médio', () => {
    const orders: Order[] = [
      makeOrder({ id: '1', channel: undefined, subtotalCents: 4000, deliveryFeeCents: 500, discountCents: 500, totalCents: 4000, paymentMethod: 'pix' }),
      makeOrder({ id: '2', channel: 'loja', subtotalCents: 2000, deliveryFeeCents: 0, totalCents: 2000, paymentMethod: 'cartao_debito' }),
      makeOrder({ id: '3', channel: '99', subtotalCents: 5000, deliveryFeeCents: 0, appNetProfitCents: 3800, discountCents: 1200, totalCents: 3800, paymentMethod: '99' }),
      makeOrder({ id: '4', channel: 'ifood', subtotalCents: 6000, deliveryFeeCents: 500, appNetProfitCents: 5200, totalCents: 5200, paymentMethod: 'ifood' }),
      makeOrder({ id: '5', channel: 'ifood', status: 'cancelado', subtotalCents: 9000, deliveryFeeCents: 500, totalCents: 9500, paymentMethod: 'ifood' }),
    ];

    const report = buildChannelsAndPaymentsReport(orders);
    const loja = report.channels.find((c) => c.channel === 'loja')!;
    const c99 = report.channels.find((c) => c.channel === '99')!;
    const ifood = report.channels.find((c) => c.channel === 'ifood')!;

    expect(loja).toEqual({
      channel: 'loja', ordersCount: 2, grossRevenueCents: 6500, retainedOrDiscountCents: 500, netRevenueCents: 6000, averageTicketCents: 3000,
    });
    expect(c99).toEqual({
      channel: '99', ordersCount: 1, grossRevenueCents: 5000, retainedOrDiscountCents: 1200, netRevenueCents: 3800, averageTicketCents: 3800,
    });
    expect(ifood).toEqual({
      channel: 'ifood', ordersCount: 1, grossRevenueCents: 6500, retainedOrDiscountCents: 1300, netRevenueCents: 5200, averageTicketCents: 5200,
    });
    expect(report.totals).toEqual({
      ordersCount: 4, grossRevenueCents: 18000, retainedOrDiscountCents: 3000, netRevenueCents: 15000, averageTicketCents: 3750,
    });
  });

  it('usa appCustomerPaidCents em pedidos de app pagos em dinheiro na entrega', () => {
    const orders: Order[] = [
      makeOrder({ id: '1', channel: '99', paymentMethod: 'dinheiro', subtotalCents: 5000, deliveryFeeCents: 0, appNetProfitCents: 3500, appCustomerPaidCents: 4200, totalCents: 3500 }),
      makeOrder({ id: '2', channel: 'ifood', paymentMethod: 'dinheiro', subtotalCents: 4000, deliveryFeeCents: 0, appNetProfitCents: 3000, appCustomerPaidCents: 3800, totalCents: 3000 }),
      makeOrder({ id: '3', channel: 'loja', paymentMethod: 'dinheiro', subtotalCents: 2000, deliveryFeeCents: 0, totalCents: 2000 }),
      makeOrder({ id: '4', channel: 'ifood', paymentMethod: 'ifood', subtotalCents: 5000, deliveryFeeCents: 0, appNetProfitCents: 4100, appCustomerPaidCents: 5000, totalCents: 4100 }),
      makeOrder({ id: '5', channel: 'loja', paymentMethod: 'a_prazo', subtotalCents: 1500, deliveryFeeCents: 0, totalCents: 1500 }),
      makeOrder({ id: '6', channel: 'loja', paymentMethod: 'cartao_credito', subtotalCents: 2500, deliveryFeeCents: 0, totalCents: 2500 }),
    ];

    const report = buildChannelsAndPaymentsReport(orders);

    expect(report.paymentTotals.dinheiro).toBe(10000);
    expect(report.paymentCounts.dinheiro).toBe(3);
    expect(report.paymentTotals.ifood).toBe(4100);
    expect(report.paymentTotals.a_prazo).toBe(1500);
    expect(report.paymentTotals.cartao_credito).toBe(2500);
    expect(report.totalReceivedCents).toBe(18100);
  });
});
