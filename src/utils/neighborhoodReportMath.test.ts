import { describe, expect, it } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import { buildNeighborhoodReport } from './neighborhoodReportMath';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 500, estimatedDeliveryMinutes: 15, region: 'centro', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'z2', neighborhood: 'Jardim das Flores', feeCents: 800, estimatedDeliveryMinutes: 25, region: 'norte', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const makeOrder = (overrides: Partial<Order>): Order => ({
  id: 'o1', orderNumber: '1900-01', operationDate: '2026-12-21', status: 'concluido', fulfillmentType: 'delivery',
  items: [], customerName: 'Ana', customerPhone: '', address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
  subtotalCents: 3000, deliveryFeeCents: 500, totalCents: 3500, paymentMethod: 'pix', changeForCents: null, changeDueCents: 0,
  notes: '', ownerId: 'u1', createdAt: '2026-12-21T19:00:00.000Z', updatedAt: '', ...overrides,
});

describe('buildNeighborhoodReport', () => {
  it('compara delivery vs retirada e ordena bairros por volume com região e tempos real/cadastrado', () => {
    const orders: Order[] = [
      makeOrder({ id: '1', address: { street: 'A', number: '1', neighborhood: 'centro', complement: '' }, deliveryFeeCents: 500, totalCents: 3500, dispatchedAt: '2026-12-21T19:20:00.000Z', deliveredAt: '2026-12-21T19:38:00.000Z' }),
      makeOrder({ id: '2', address: { street: 'B', number: '2', neighborhood: 'Centro', complement: '' }, deliveryFeeCents: 500, totalCents: 2500, dispatchedAt: '2026-12-21T20:00:00.000Z', deliveredAt: '2026-12-21T20:22:00.000Z' }),
      makeOrder({ id: '3', address: { street: 'C', number: '3', neighborhood: 'Jd das Flores', complement: '' }, deliveryFeeCents: 800, totalCents: 4800 }),
      makeOrder({ id: '4', fulfillmentType: 'retirada', deliveryFeeCents: 0, totalCents: 2000 }),
      makeOrder({ id: '5', status: 'cancelado', deliveryFeeCents: 900, totalCents: 9000 }),
    ];

    const report = buildNeighborhoodReport(orders, ZONES);
    expect(report.totalOrdersCount).toBe(4);
    expect(report.delivery).toEqual({ count: 3, sharePct: 75, revenueCents: 10800 });
    expect(report.pickup).toEqual({ count: 1, sharePct: 25, revenueCents: 2000 });
    expect(report.neighborhoods).toHaveLength(2);
    expect(report.neighborhoods[0]).toMatchObject({
      neighborhood: 'Centro', region: 'centro', ordersCount: 2, deliveryFeesCents: 1000,
      averageDeliveryMinutes: 20, deliverySamplesCount: 2, estimatedDeliveryMinutes: 15,
    });
    expect(report.neighborhoods[1]).toMatchObject({
      neighborhood: 'Jardim das Flores', region: 'norte', ordersCount: 1, deliveryFeesCents: 800,
      averageDeliveryMinutes: null, deliverySamplesCount: 0, estimatedDeliveryMinutes: 25,
    });
  });

  it('agrupa bairro não cadastrado como sem região e trata lista vazia', () => {
    expect(buildNeighborhoodReport([], ZONES).totalOrdersCount).toBe(0);
    const report = buildNeighborhoodReport([
      makeOrder({ id: '1', address: { street: 'X', number: '1', neighborhood: 'Novo Horizonte', complement: '' }, deliveryFeeCents: 700 }),
    ], ZONES);
    expect(report.neighborhoods[0]).toMatchObject({
      neighborhood: 'Novo Horizonte', region: null, ordersCount: 1, deliveryFeesCents: 700, estimatedDeliveryMinutes: null,
    });
  });
});
