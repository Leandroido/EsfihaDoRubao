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
      { ...BASE_ORDER, id: 'o2', deliveryFeeCents: 500 },
      { ...BASE_ORDER, id: 'o3', deliveryFeeCents: 600, motoboyExpenseTypeId: 'm1', motoboyName: 'Motoboy A' },
      { ...BASE_ORDER, id: 'o4', deliveryFeeCents: 800, motoboyExpenseTypeId: 'm1', motoboyName: 'Motoboy A' },
    ];

    const groups = groupFeesByMotoboy(orders);
    expect(groups.map((g) => ({ label: g.label, count: g.orders.length, total: g.totalFeesCents, isUnassigned: g.isUnassigned }))).toEqual([
      { label: 'Motoboy A', count: 2, total: 1400, isUnassigned: false },
      { label: 'Motoboy B', count: 1, total: 700, isUnassigned: false },
      { label: 'Sem motoboy vinculado', count: 1, total: 500, isUnassigned: true },
    ]);
  });
});
