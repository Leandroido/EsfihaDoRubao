import type { Order } from '@/src/types/order';
import { normalizePhoneDigits } from './customerLookup';

/** Consolidado de vendas a prazo de um cliente específico. */
export interface CreditCustomerGroup {
  key: string;
  customerName: string;
  customerPhone: string;
  openOrders: Order[];
  paidOrders: Order[];
  openTotalCents: number;
  paidTotalCents: number;
}

/** Resumo geral das vendas a prazo (em aberto e recebidas). */
export interface CreditSalesSummary {
  totalOpenCents: number;
  totalPaidCents: number;
  openOrdersCount: number;
  paidOrdersCount: number;
  openCustomersCount: number;
  customers: CreditCustomerGroup[];
}

/** Agrupa pedidos "a prazo" por cliente (telefone normalizado ou nome) e totaliza saldos. */
export function groupCreditOrdersByCustomer(orders: readonly Order[]): CreditSalesSummary {
  const map = new Map<string, CreditCustomerGroup>();
  let totalOpenCents = 0;
  let totalPaidCents = 0;
  let openOrdersCount = 0;
  let paidOrdersCount = 0;

  for (const order of orders) {
    if (order.paymentMethod !== 'a_prazo' || order.status === 'cancelado') continue;
    const phoneDigits = normalizePhoneDigits(order.customerPhone);
    const nameKey = order.customerName.trim().toLowerCase();
    const key = phoneDigits.length >= 8 ? `phone:${phoneDigits}` : `name:${nameKey || order.id}`;

    let group = map.get(key);
    if (!group) {
      group = {
        key,
        customerName: order.customerName.trim() || 'Sem nome',
        customerPhone: order.customerPhone.trim(),
        openOrders: [],
        paidOrders: [],
        openTotalCents: 0,
        paidTotalCents: 0,
      };
      map.set(key, group);
    } else if (!group.customerPhone && order.customerPhone.trim()) {
      group.customerPhone = order.customerPhone.trim();
    }

    if (order.creditPaid) {
      group.paidOrders.push(order);
      group.paidTotalCents += order.totalCents;
      totalPaidCents += order.totalCents;
      paidOrdersCount += 1;
    } else {
      group.openOrders.push(order);
      group.openTotalCents += order.totalCents;
      totalOpenCents += order.totalCents;
      openOrdersCount += 1;
    }
  }

  const customers = [...map.values()].sort((a, b) => {
    if (a.openTotalCents !== b.openTotalCents) return b.openTotalCents - a.openTotalCents;
    return a.customerName.localeCompare(b.customerName, 'pt-BR');
  });

  const openCustomersCount = customers.filter((c) => c.openOrders.length > 0).length;

  return {
    totalOpenCents,
    totalPaidCents,
    openOrdersCount,
    paidOrdersCount,
    openCustomersCount,
    customers,
  };
}
