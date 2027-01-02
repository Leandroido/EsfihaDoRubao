import { describe, expect, it } from 'vitest';
import type { Order } from '@/src/types/order';
import type { DailyStaffEntry } from '@/src/types/staff';
import { buildStaffPeriodReport } from './staffReportMath';

const makeEntry = (overrides: Partial<DailyStaffEntry>): DailyStaffEntry => ({
  id: 'ds-1',
  operationDate: '2026-12-21',
  staffMemberId: 'st-1',
  staffName: 'Carlos',
  staffRole: 'motoboy',
  dailyRateCents: 6000,
  notes: '',
  active: true,
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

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
  deliveryFeeCents: 600,
  totalCents: 3600,
  paymentMethod: 'pix',
  changeForCents: null,
  changeDueCents: 0,
  notes: '',
  motoboyExpenseTypeId: null,
  motoboyName: null,
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

describe('buildStaffPeriodReport', () => {
  it('agrupa todas as diárias (inclusive inativas) por cargo com % sobre faturamento bruto', () => {
    const entries: DailyStaffEntry[] = [
      makeEntry({ id: '1', staffMemberId: 'e1', staffName: 'Bia', staffRole: 'esfiheiro', dailyRateCents: 10000 }),
      makeEntry({ id: '2', staffMemberId: 'e1', staffName: 'Bia', staffRole: 'esfiheiro', dailyRateCents: 5000, active: false, operationDate: '2026-12-22' }),
      makeEntry({ id: '3', staffMemberId: 'a1', staffName: 'Lia', staffRole: 'ajudante', dailyRateCents: 8000 }),
      makeEntry({ id: '4', staffMemberId: 'm1', staffName: 'João', staffRole: 'motoboy', dailyRateCents: 7000 }),
      makeEntry({ id: '5', staffMemberId: 't1', staffName: 'Rui', staffRole: 'atendente', dailyRateCents: 5000 }),
      makeEntry({ id: '6', staffMemberId: 'g1', staffName: 'Rubão', staffRole: 'gerente', dailyRateCents: 15000 }),
    ];

    const report = buildStaffPeriodReport(entries, [], 100000);

    expect(report.totalShiftsCount).toBe(6);
    expect(report.totalPaidCents).toBe(50000);
    expect(report.grossRevenueSharePct).toBeCloseTo(50, 2);
    expect(report.roles.map((r) => r.label)).toEqual(['Esfiheiro', 'Ajudante', 'Atendente', 'Motoboy', 'Gerente']);
    expect(report.roles[0]).toMatchObject({ role: 'esfiheiro', shiftsCount: 2, totalPaidCents: 15000 });
    expect(report.roles[0].grossRevenueSharePct).toBeCloseTo(15, 2);

    const bia = report.people.find((p) => p.key === 'e1');
    expect(bia).toMatchObject({ shiftsCount: 2, totalPaidCents: 15000, averageShiftCents: 7500, inactiveShiftsCount: 1 });
  });

  it('consolida taxas de entrega por motoboy e agrupa entregas sem motoboy', () => {
    const entries: DailyStaffEntry[] = [
      makeEntry({ id: '1', staffMemberId: 'm1', staffName: 'João', staffRole: 'motoboy', dailyRateCents: 7000 }),
    ];
    const orders: Order[] = [
      makeOrder({ id: 'o1', motoboyExpenseTypeId: 'm1', motoboyName: 'João', deliveryFeeCents: 700 }),
      makeOrder({ id: 'o2', motoboyExpenseTypeId: 'm1', motoboyName: 'João', deliveryFeeCents: 500 }),
      makeOrder({ id: 'o3', motoboyExpenseTypeId: 'm-extra', motoboyName: 'Pedro', deliveryFeeCents: 800 }),
      makeOrder({ id: 'o4', motoboyExpenseTypeId: null, motoboyName: null, deliveryFeeCents: 600 }),
      makeOrder({ id: 'o5', motoboyExpenseTypeId: undefined, deliveryFeeCents: 400 }),
      makeOrder({ id: 'o6', status: 'cancelado', motoboyExpenseTypeId: 'm1', deliveryFeeCents: 999 }),
      makeOrder({ id: 'o7', fulfillmentType: 'retirada', motoboyExpenseTypeId: null, deliveryFeeCents: 0 }),
    ];

    const report = buildStaffPeriodReport(entries, orders, 0);

    expect(report.grossRevenueSharePct).toBeNull();
    expect(report.people.find((p) => p.key === 'm1')).toMatchObject({ deliveriesCount: 2, deliveryFeesCents: 1200 });
    expect(report.people.find((p) => p.key === 'm-extra')).toMatchObject({ name: 'Pedro', role: 'motoboy', shiftsCount: 0, deliveriesCount: 1, deliveryFeesCents: 800 });
    expect(report.unassignedDeliveriesCount).toBe(2);
    expect(report.unassignedDeliveryFeesCents).toBe(1000);
    expect(report.totalDeliveriesCount).toBe(5);
    expect(report.totalDeliveryFeesCents).toBe(3000);
  });
});
