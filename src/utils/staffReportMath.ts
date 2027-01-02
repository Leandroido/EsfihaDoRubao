import type { Order } from '@/src/types/order';
import type { StaffPeriodReport, StaffPersonReportRow, StaffRoleReportRow } from '@/src/types/report';
import type { DailyStaffEntry, StaffRole } from '@/src/types/staff';
import { STAFF_ROLE_ORDER } from './staffMath';

/** Rótulos curtos dos cargos exibidos nas tabelas de relatório de equipe. */
export const STAFF_ROLE_SHORT_LABELS: Record<StaffRole, string> = {
  esfiheiro: 'Esfiheiro',
  ajudante: 'Ajudante',
  atendente: 'Atendente',
  motoboy: 'Motoboy',
  gerente: 'Gerente',
};

const pctOf = (part: number, total: number): number | null => (total > 0 ? (part / total) * 100 : null);

/** Consolida diárias da equipe (incluindo registros com active === false) por cargo, por pessoa e taxas de entrega. */
export function buildStaffPeriodReport(
  entries: readonly DailyStaffEntry[],
  orders: readonly Order[],
  grossRevenueCents: number,
): StaffPeriodReport {
  const roleMap = new Map<StaffRole, StaffRoleReportRow>(
    STAFF_ROLE_ORDER.map((role) => [role, { role, label: STAFF_ROLE_SHORT_LABELS[role], shiftsCount: 0, totalPaidCents: 0, grossRevenueSharePct: null }]),
  );
  const personMap = new Map<string, StaffPersonReportRow & { latestDate: string }>();
  let totalShiftsCount = 0;
  let totalPaidCents = 0;

  for (const entry of entries) {
    const rate = Math.max(0, Math.trunc(entry.dailyRateCents));
    const roleRow = roleMap.get(entry.staffRole);
    if (roleRow) { roleRow.shiftsCount += 1; roleRow.totalPaidCents += rate; }
    totalShiftsCount += 1;
    totalPaidCents += rate;
    const isInactive = entry.active === false;
    const prev = personMap.get(entry.staffMemberId);
    if (!prev) {
      personMap.set(entry.staffMemberId, {
        key: entry.staffMemberId, name: entry.staffName, role: entry.staffRole, shiftsCount: 1,
        totalPaidCents: rate, averageShiftCents: rate, inactiveShiftsCount: isInactive ? 1 : 0,
        deliveriesCount: 0, deliveryFeesCents: 0, latestDate: entry.operationDate,
      });
      continue;
    }
    prev.shiftsCount += 1;
    prev.totalPaidCents += rate;
    prev.averageShiftCents = Math.round(prev.totalPaidCents / prev.shiftsCount);
    if (isInactive) prev.inactiveShiftsCount += 1;
    if (entry.operationDate >= prev.latestDate) { prev.name = entry.staffName; prev.role = entry.staffRole; prev.latestDate = entry.operationDate; }
  }

  let unassignedDeliveriesCount = 0;
  let unassignedDeliveryFeesCents = 0;
  let totalDeliveriesCount = 0;
  let totalDeliveryFeesCents = 0;

  for (const order of orders) {
    if (order.status === 'cancelado' || order.fulfillmentType !== 'delivery') continue;
    const fee = Math.max(0, Math.trunc(order.deliveryFeeCents));
    totalDeliveriesCount += 1;
    totalDeliveryFeesCents += fee;
    const motoboyId = order.motoboyExpenseTypeId?.trim();
    if (!motoboyId) { unassignedDeliveriesCount += 1; unassignedDeliveryFeesCents += fee; continue; }
    const person = personMap.get(motoboyId) ?? {
      key: motoboyId, name: order.motoboyName?.trim() || 'Motoboy', role: 'motoboy' as StaffRole,
      shiftsCount: 0, totalPaidCents: 0, averageShiftCents: 0, inactiveShiftsCount: 0,
      deliveriesCount: 0, deliveryFeesCents: 0, latestDate: '',
    };
    person.deliveriesCount += 1;
    person.deliveryFeesCents += fee;
    personMap.set(motoboyId, person);
  }

  const roles = STAFF_ROLE_ORDER.map((role) => {
    const row = roleMap.get(role)!;
    return { ...row, grossRevenueSharePct: pctOf(row.totalPaidCents, grossRevenueCents) };
  });
  const people: StaffPersonReportRow[] = [...personMap.values()]
    .map(({ latestDate: _ignored, ...person }) => person)
    .sort((a, b) => STAFF_ROLE_ORDER.indexOf(a.role) - STAFF_ROLE_ORDER.indexOf(b.role) || b.totalPaidCents - a.totalPaidCents || b.deliveryFeesCents - a.deliveryFeesCents || a.name.localeCompare(b.name, 'pt-BR'));

  return {
    roles, people, totalShiftsCount, totalPaidCents,
    grossRevenueSharePct: pctOf(totalPaidCents, grossRevenueCents),
    unassignedDeliveriesCount, unassignedDeliveryFeesCents, totalDeliveriesCount, totalDeliveryFeesCents,
  };
}
