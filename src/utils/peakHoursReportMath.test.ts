import { describe, expect, it } from 'vitest';
import type { Order } from '@/src/types/order';
import { buildPeakHoursReport } from './peakHoursReportMath';

const localIso = (year: number, month: number, day: number, hour: number, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).toISOString();

const makeOrder = (overrides: Partial<Order>): Order => ({
  id: 'o1', orderNumber: '1900-01', operationDate: '2026-12-21', status: 'concluido', fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Esfiha', unitPriceCents: 600, quantity: 3, notes: '' }],
  customerName: 'Ana', customerPhone: '', address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
  subtotalCents: 1800, deliveryFeeCents: 500, totalCents: 2300, paymentMethod: 'pix', changeForCents: null, changeDueCents: 0,
  notes: '', ownerId: 'u1', createdAt: localIso(2026, 12, 21, 19, 10), updatedAt: '', ...overrides,
});

describe('buildPeakHoursReport', () => {
  it('agrupa por faixa horária e dia da semana e destaca gargalo pelo maior tempo médio de preparo', () => {
    const orders: Order[] = [
      makeOrder({ id: '1', operationDate: '2026-12-21', createdAt: localIso(2026, 12, 21, 18, 15), readyAt: localIso(2026, 12, 21, 18, 30), totalCents: 2000 }),
      makeOrder({ id: '2', operationDate: '2026-12-21', createdAt: localIso(2026, 12, 21, 20, 10), readyAt: localIso(2026, 12, 21, 20, 45), totalCents: 4000, items: [{ productId: 'p1', productName: 'Esfiha', unitPriceCents: 500, quantity: 8, notes: '' }] }),
      makeOrder({ id: '3', operationDate: '2026-12-26', createdAt: localIso(2026, 12, 26, 23, 20), readyAt: localIso(2026, 12, 26, 23, 40), totalCents: 3000 }),
      makeOrder({ id: '4', status: 'cancelado', operationDate: '2026-12-21', createdAt: localIso(2026, 12, 21, 20, 30), totalCents: 9000 }),
    ];

    const report = buildPeakHoursReport(orders);
    expect(report.totalOrdersCount).toBe(3);
    expect(report.totalItemsQty).toBe(14);

    const h20 = report.hourlyRows.find((r) => r.key === '20_21')!;
    const h23 = report.hourlyRows.find((r) => r.key === '23_plus')!;
    expect(h20).toMatchObject({ label: '20h–21h', ordersCount: 1, itemsQty: 8, revenueCents: 4000, averagePrepMinutes: 35, isBottleneck: true });
    expect(h23).toMatchObject({ label: '23h+', ordersCount: 1, averagePrepMinutes: 20, isBottleneck: false });
    expect(report.hourlyRows.find((r) => r.key === 'before_18')).toBeUndefined();

    expect(report.weekdayRows.map((r) => r.label)).toEqual(['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']);
    expect(report.weekdayRows.find((r) => r.key === 'seg')).toMatchObject({ ordersCount: 2, itemsQty: 11, revenueCents: 6000, averagePrepMinutes: 25, isBottleneck: true });
    expect(report.weekdayRows.find((r) => r.key === 'sab')).toMatchObject({ ordersCount: 1, itemsQty: 3, revenueCents: 3000, averagePrepMinutes: 20, isBottleneck: false });
  });

  it('destaca maior volume quando não há registros de tempo de preparo e exibe Antes das 18h se houver pedidos', () => {
    const orders: Order[] = [
      makeOrder({ id: '1', createdAt: localIso(2026, 12, 21, 17, 30) }),
      makeOrder({ id: '2', createdAt: localIso(2026, 12, 21, 19, 10) }),
      makeOrder({ id: '3', createdAt: localIso(2026, 12, 21, 19, 40) }),
    ];

    const report = buildPeakHoursReport(orders);
    expect(report.hourlyRows.find((r) => r.key === 'before_18')).toMatchObject({ ordersCount: 1, isBottleneck: false });
    expect(report.hourlyRows.find((r) => r.key === '19_20')).toMatchObject({ ordersCount: 2, averagePrepMinutes: null, isBottleneck: true });
  });
});
