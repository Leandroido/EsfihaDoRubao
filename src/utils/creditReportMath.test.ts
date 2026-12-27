import { describe, expect, it } from 'vitest';
import type { Order } from '@/src/types/order';
import { groupCreditOrdersByCustomer } from './creditReportMath';

const BASE_ORDER: Order = {
  id: 'o1',
  orderNumber: '1900-01',
  operationDate: '2026-12-26',
  status: 'concluido',
  fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 700, quantity: 2, notes: '' }],
  customerName: 'Carlos Silva',
  customerPhone: '(12) 99999-1111',
  address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
  subtotalCents: 1400,
  deliveryFeeCents: 600,
  totalCents: 2000,
  paymentMethod: 'a_prazo',
  creditPaid: false,
  creditPaidAt: null,
  creditSettledMethod: null,
  changeForCents: null,
  changeDueCents: 0,
  notes: '',
  ownerId: 'u1',
  createdAt: '2026-12-26T19:00:00.000Z',
  updatedAt: '2026-12-26T19:00:00.000Z',
};

describe('groupCreditOrdersByCustomer', () => {
  it('agrupa vendas a prazo pelo telefone normalizado, separa pagas/abertas e ignora canceladas', () => {
    const orders: Order[] = [
      BASE_ORDER,
      { ...BASE_ORDER, id: 'o2', customerPhone: '12999991111', totalCents: 1500, creditPaid: true },
      { ...BASE_ORDER, id: 'o3', customerName: 'Maria Souza', customerPhone: '(12) 98888-2222', totalCents: 3500, creditPaid: false },
      { ...BASE_ORDER, id: 'o4', status: 'cancelado', totalCents: 9900, creditPaid: false },
      { ...BASE_ORDER, id: 'o5', paymentMethod: 'pix', totalCents: 5000 },
    ];

    const summary = groupCreditOrdersByCustomer(orders);
    expect(summary.totalOpenCents).toBe(5500);
    expect(summary.totalPaidCents).toBe(1500);
    expect(summary.openOrdersCount).toBe(2);
    expect(summary.paidOrdersCount).toBe(1);
    expect(summary.openCustomersCount).toBe(2);
    expect(summary.customers.map((c) => c.customerName)).toEqual(['Maria Souza', 'Carlos Silva']);
    expect(summary.customers[1].openOrders).toHaveLength(1);
    expect(summary.customers[1].paidOrders).toHaveLength(1);
  });
});
