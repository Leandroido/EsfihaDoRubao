import type { Order } from '@/src/types/order';
import type { PeakBucketRow, PeakHoursReport } from '@/src/types/report';
import { calculateDurationMinutes } from './prepTimeMath';

interface BucketAcc {
  key: string;
  label: string;
  ordersCount: number;
  itemsQty: number;
  revenueCents: number;
  prepSum: number;
  prepSamplesCount: number;
}

const HOUR_BUCKETS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'before_18', label: 'Antes das 18h' },
  { key: '18_19', label: '18h–19h' },
  { key: '19_20', label: '19h–20h' },
  { key: '20_21', label: '20h–21h' },
  { key: '21_22', label: '21h–22h' },
  { key: '22_23', label: '22h–23h' },
  { key: '23_plus', label: '23h+' },
];

const WEEKDAY_ORDER: ReadonlyArray<{ day: number; key: string; label: string }> = [
  { day: 1, key: 'seg', label: 'Seg' },
  { day: 2, key: 'ter', label: 'Ter' },
  { day: 3, key: 'qua', label: 'Qua' },
  { day: 4, key: 'qui', label: 'Qui' },
  { day: 5, key: 'sex', label: 'Sex' },
  { day: 6, key: 'sab', label: 'Sáb' },
  { day: 0, key: 'dom', label: 'Dom' },
];

const resolveHourKey = (createdAt: string): string | null => {
  const ms = Date.parse(createdAt);
  if (!Number.isFinite(ms)) return null;
  const hour = new Date(ms).getHours();
  if (hour >= 23 || hour < 6) return '23_plus';
  if (hour < 18) return 'before_18';
  return `${hour}_${hour + 1}`;
};

const resolveWeekday = (dateIso: string): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getDay();
};

const finalizeRows = (items: readonly BucketAcc[]): PeakBucketRow[] => {
  const rows = items.map(({ prepSum, ...rest }) => ({
    ...rest,
    averagePrepMinutes: rest.prepSamplesCount > 0 ? Math.round(prepSum / rest.prepSamplesCount) : null,
    isBottleneck: false,
  }));
  const maxPrep = Math.max(0, ...rows.map((r) => r.averagePrepMinutes ?? 0));
  const maxOrders = Math.max(0, ...rows.map((r) => r.ordersCount));
  return rows.map((row) => ({
    ...row,
    isBottleneck: maxPrep > 0 ? row.averagePrepMinutes === maxPrep : maxOrders > 0 && row.ordersCount === maxOrders,
  }));
};

const addToBucket = (acc: BucketAcc, itemsQty: number, revenue: number, prepMin: number | null) => {
  acc.ordersCount += 1;
  acc.itemsQty += itemsQty;
  acc.revenueCents += revenue;
  if (prepMin !== null) { acc.prepSum += prepMin; acc.prepSamplesCount += 1; }
};

/** Agrupa pedidos válidos por faixa de horário e dia da semana, destacando os gargalos da bancada. */
export function buildPeakHoursReport(orders: readonly Order[]): PeakHoursReport {
  const hourMap = new Map<string, BucketAcc>(HOUR_BUCKETS.map((b) => [b.key, { ...b, ordersCount: 0, itemsQty: 0, revenueCents: 0, prepSum: 0, prepSamplesCount: 0 }]));
  const weekdayMap = new Map<number, BucketAcc>(WEEKDAY_ORDER.map((w) => [w.day, { key: w.key, label: w.label, ordersCount: 0, itemsQty: 0, revenueCents: 0, prepSum: 0, prepSamplesCount: 0 }]));
  let totalOrdersCount = 0;
  let totalItemsQty = 0;

  for (const order of orders) {
    if (order.status === 'cancelado') continue;
    const qty = order.items.reduce((sum, item) => sum + Math.max(0, Math.trunc(item.quantity)), 0);
    const revenue = Math.trunc(order.totalCents);
    const prepMin = calculateDurationMinutes(order.createdAt, order.readyAt);
    totalOrdersCount += 1;
    totalItemsQty += qty;

    const hourKey = resolveHourKey(order.createdAt);
    if (hourKey) addToBucket(hourMap.get(hourKey)!, qty, revenue, prepMin);
    const day = resolveWeekday(order.operationDate);
    if (day !== null) addToBucket(weekdayMap.get(day)!, qty, revenue, prepMin);
  }

  const hourlyAcc = HOUR_BUCKETS.map((b) => hourMap.get(b.key)!).filter((b) => b.key !== 'before_18' || b.ordersCount > 0);
  const weekdayAcc = WEEKDAY_ORDER.map((w) => weekdayMap.get(w.day)!);
  return { totalOrdersCount, totalItemsQty, hourlyRows: finalizeRows(hourlyAcc), weekdayRows: finalizeRows(weekdayAcc) };
}
