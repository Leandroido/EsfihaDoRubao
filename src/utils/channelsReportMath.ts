import type { Order, OrderChannel, PaymentMethod } from '@/src/types/order';
import type { ChannelReportRow, ChannelsPaymentsReport } from '@/src/types/report';

/** Ordem fixa de exibição dos canais de venda nos relatórios. */
export const ORDER_CHANNEL_ORDER: readonly OrderChannel[] = ['loja', '99', 'ifood'];

/** Ordem fixa de exibição dos meios de pagamento nos relatórios. */
export const PAYMENT_METHOD_ORDER: readonly PaymentMethod[] = [
  'pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo', '99', 'ifood',
];

const normalizeChannel = (channel: Order['channel']): OrderChannel =>
  channel === '99' || channel === 'ifood' ? channel : 'loja';

/**
 * Consolida pedidos válidos por canal (bruto, descontos/repasses, líquido e ticket médio)
 * e totais recebidos por meio de pagamento (usando appCustomerPaidCents em dinheiro no app).
 */
export function buildChannelsAndPaymentsReport(orders: readonly Order[]): ChannelsPaymentsReport {
  const channelMap = new Map<OrderChannel, ChannelReportRow>(
    ORDER_CHANNEL_ORDER.map((channel) => [
      channel,
      { channel, ordersCount: 0, grossRevenueCents: 0, retainedOrDiscountCents: 0, netRevenueCents: 0, averageTicketCents: 0 },
    ]),
  );
  const paymentTotals: Record<PaymentMethod, number> = {
    pix: 0, dinheiro: 0, cartao_credito: 0, cartao_debito: 0, a_prazo: 0, '99': 0, ifood: 0,
  };
  const paymentCounts: Record<PaymentMethod, number> = {
    pix: 0, dinheiro: 0, cartao_credito: 0, cartao_debito: 0, a_prazo: 0, '99': 0, ifood: 0,
  };
  let totalReceivedCents = 0;

  for (const order of orders) {
    if (order.status === 'cancelado') continue;
    const channel = normalizeChannel(order.channel);
    const row = channelMap.get(channel)!;
    const gross = Math.trunc(order.subtotalCents) + Math.trunc(order.deliveryFeeCents);
    const net = Math.trunc(order.totalCents);
    const retained = order.discountCents !== undefined ? Math.trunc(order.discountCents) : gross - net;

    row.ordersCount += 1;
    row.grossRevenueCents += gross;
    row.retainedOrDiscountCents += retained;
    row.netRevenueCents += net;

    const isAppCash =
      (channel === '99' || channel === 'ifood') &&
      order.paymentMethod === 'dinheiro' &&
      typeof order.appCustomerPaidCents === 'number' &&
      Number.isFinite(order.appCustomerPaidCents);
    const received = isAppCash ? Math.max(0, Math.trunc(order.appCustomerPaidCents!)) : Math.max(0, net);

    paymentTotals[order.paymentMethod] += received;
    paymentCounts[order.paymentMethod] += 1;
    totalReceivedCents += received;
  }

  const channels = ORDER_CHANNEL_ORDER.map((channel) => {
    const row = channelMap.get(channel)!;
    return { ...row, averageTicketCents: row.ordersCount > 0 ? Math.round(row.netRevenueCents / row.ordersCount) : 0 };
  });
  const totalOrders = channels.reduce((sum, r) => sum + r.ordersCount, 0);
  const totalGross = channels.reduce((sum, r) => sum + r.grossRevenueCents, 0);
  const totalRetained = channels.reduce((sum, r) => sum + r.retainedOrDiscountCents, 0);
  const totalNet = channels.reduce((sum, r) => sum + r.netRevenueCents, 0);

  return {
    channels,
    totals: {
      ordersCount: totalOrders,
      grossRevenueCents: totalGross,
      retainedOrDiscountCents: totalRetained,
      netRevenueCents: totalNet,
      averageTicketCents: totalOrders > 0 ? Math.round(totalNet / totalOrders) : 0,
    },
    paymentTotals,
    paymentCounts,
    totalReceivedCents,
  };
}
