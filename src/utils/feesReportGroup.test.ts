import { describe, expect, it } from 'vitest';
import type { Order } from '@/src/types/order';
import { groupFeesByMotoboy } from './feesReportGroup';

const BASE_ORDER: Order = {
  id: 'o1',
  orderNumber: '1900-01',
  operationDate: '2026-12-27',
  status: 'saiu_para_entrega',
  fulfillmentType: 'delivery',
  items: [],
  customerName: 'Ana',
  customerPhone: '',
  address: { street: 'Rua A', number: '1', neighborhood: 'Centro', complement: '' },
  subtotalCents: 2000,
  deliveryFeeCents: 600,
  totalCents: 2600,
  paymentMethod: 'pix',
  changeForCents: null,
  changeDueCents: 0,
  notes: '',
  ownerId: 'u1',
  createdAt: '2026-12-27T22:00:00Z',
  updatedAt: '2026-12-27T22:00:00Z',
};

describe('groupFeesByMotoboy', () => {
  it('agrupa por motoboy ordenado alfabeticamente, soma subtotais e deixa sem vínculo por último', () => {
    const orders: Order[] = [
      { ...BASE_ORDER, id: 'o1', deliveryFeeCents: 700, motoboyExpenseTypeId: 'm2', motoboyName: 'Motoboy B' },
      { ...BASE_ORDER, id: 'o2', deliveryFeeCents: 500, motoboyExpenseTypeId: null, motoboyName: null },
      { ...BASE_ORDER, id: 'o3', deliveryFeeCents: 600, motoboyExpenseTypeId: 'm1', motoboyName: 'Motoboy A' },
      { ...BASE_ORDER, id: 'o4', deliveryFeeCents: 800, motoboyExpenseTypeId: 'm1', motoboyName: 'Motoboy A' },
    ];

    const groups = groupFeesByMotoboy(orders);
    expect(groups.map((g) => ({ label: g.label, count: g.orders.length, total: g.totalFeesCents, isUnassigned: g.isUnassigned }))).toEqual([
      { label: 'Motoboy A', count: 2, total: 1400, isUnassigned: false },
      { label: 'Motoboy B', count: 1, total: 700, isUnassigned: false },
      { label: 'Sem motoboy', count: 1, total: 500, isUnassigned: true },
    ]);
  });

  it('soma diária cadastrada com taxas por id ou nome e mantém grupo sem vínculo sem diária', () => {
    const orders: Order[] = [
      { ...BASE_ORDER, id: 'o1', deliveryFeeCents: 600, motoboyExpenseTypeId: 'm1', motoboyName: 'João' },
      { ...BASE_ORDER, id: 'o2', deliveryFeeCents: 700, motoboyExpenseTypeId: 'old-id', motoboyName: 'pedro' },
      { ...BASE_ORDER, id: 'o3', deliveryFeeCents: 500 },
    ];
    const groups = groupFeesByMotoboy(orders, [
      { staffMemberId: 'm1', staffName: 'João', dailyRateCents: 8000 },
      { staffMemberId: 'm2', staffName: 'Pedro', dailyRateCents: 6000 },
    ]);

    expect(groups.map((g) => ({
      label: g.label,
      hasDailyEntry: g.hasDailyEntry,
      dailyAmountCents: g.dailyAmountCents,
      totalFeesCents: g.totalFeesCents,
      totalPayoutCents: g.totalPayoutCents,
    }))).toEqual([
      { label: 'João', hasDailyEntry: true, dailyAmountCents: 8000, totalFeesCents: 600, totalPayoutCents: 8600 },
      { label: 'pedro', hasDailyEntry: true, dailyAmountCents: 6000, totalFeesCents: 700, totalPayoutCents: 6700 },
      { label: 'Sem motoboy', hasDailyEntry: false, dailyAmountCents: 0, totalFeesCents: 500, totalPayoutCents: 500 },
    ]);
  });
});
