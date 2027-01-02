import { describe, expect, it } from 'vitest';
import type { CustomerRecord } from '@/src/types/customer';
import type { Order } from '@/src/types/order';
import { buildCustomerCrmReport, buildReactivationWhatsAppUrl } from './customerCrmReportMath';

const makeOrder = (overrides: Partial<Order>): Order => ({
  id: 'o1', orderNumber: '1900-01', operationDate: '2026-12-20', status: 'concluido', fulfillmentType: 'delivery',
  items: [], customerName: 'Ana', customerPhone: '(12) 99111-2222', address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
  subtotalCents: 3000, deliveryFeeCents: 500, totalCents: 3500, paymentMethod: 'pix', changeForCents: null, changeDueCents: 0,
  notes: '', ownerId: 'u1', createdAt: '', updatedAt: '', ...overrides,
});

const CUSTOMERS: CustomerRecord[] = [
  {
    phoneKey: '12991112222', phone: '(12) 99111-2222', name: 'Ana Paula',
    address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
    deliveryFeeCents: 500, deliveryNotes: '', ownerId: 'u1', createdAt: '', updatedAt: '',
  },
];

describe('buildCustomerCrmReport', () => {
  it('cruza pedidos por phoneKey com /customers, ordena VIPs e detecta sumidos (2+ pedidos e > 30 dias)', () => {
    const orders: Order[] = [
      makeOrder({ id: '1', customerPhone: '(12) 99111-2222', customerName: 'Ana', operationDate: '2026-11-15', totalCents: 4000 }),
      makeOrder({ id: '2', customerPhone: '12991112222', customerName: 'Ana P.', operationDate: '2026-11-20', totalCents: 6000 }),
      makeOrder({ id: '3', customerPhone: '(12) 99222-3333', customerName: 'Carlos', operationDate: '2026-12-28', totalCents: 12000 }),
      makeOrder({ id: '4', customerPhone: '(12) 99333-4444', customerName: 'Beto', operationDate: '2026-10-01', totalCents: 3000 }),
      makeOrder({ id: '5', customerPhone: '(12) 99111-2222', status: 'cancelado', operationDate: '2026-12-30', totalCents: 9999 }),
      makeOrder({ id: '6', customerPhone: '', customerName: 'Sem Tel', operationDate: '2026-11-01', totalCents: 5000 }),
    ];

    const report = buildCustomerCrmReport(orders, CUSTOMERS, '2027-01-02');
    expect(report.totalTrackedCustomers).toBe(3);
    expect(report.topCustomers.map((c) => c.name)).toEqual(['Carlos', 'Ana Paula', 'Beto']);
    expect(report.topCustomers[1]).toMatchObject({ ordersCount: 2, totalSpentCents: 10000, lastOrderDate: '2026-11-20', daysSinceLastOrder: 43 });

    expect(report.inactiveCustomers).toHaveLength(1);
    expect(report.inactiveCustomers[0].name).toBe('Ana Paula');
    expect(report.inactiveCustomers[0].whatsappUrl).toMatch(/^https:\/\/wa\.me\/5512991112222\?text=/);
    expect(decodeURIComponent(report.inactiveCustomers[0].whatsappUrl)).toContain('Ana');
  });

  it('formata URL wa.me com DDI 55 para números brasileiros sem código do país', () => {
    const url = buildReactivationWhatsAppUrl('12998887777', 'João Silva');
    expect(url.startsWith('https://wa.me/5512998887777?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('João');
  });
});
