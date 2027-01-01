import type { DailyFeesMotoboyEntry, Order } from '@/src/types/order';

/** Grupo de entregas, taxas e diária fixa pertencentes a um motoboy no fechamento do dia. */
export interface MotoboyFeesGroup {
  key: string;
  label: string;
  isUnassigned: boolean;
  orders: Order[];
  totalFeesCents: number;
  dailyAmountCents: number;
  totalPayoutCents: number;
  hasDailyEntry: boolean;
}

const UNASSIGNED_KEY = '__sem_motoboy__';
const UNASSIGNED_LABEL = 'Sem motoboy';

function findDailyAmount(
  entries: readonly DailyFeesMotoboyEntry[] | undefined,
  staffMemberId: string | null | undefined,
  label: string,
): { found: boolean; amountCents: number } {
  if (!entries || entries.length === 0) return { found: false, amountCents: 0 };
  const id = staffMemberId?.trim();
  const normLabel = label.trim().toLowerCase();
  const match = entries.find(
    (m) => (id && m.staffMemberId.trim() === id) || m.staffName.trim().toLowerCase() === normLabel,
  );
  if (!match) return { found: false, amountCents: 0 };
  return { found: true, amountCents: Math.max(0, Math.trunc(match.dailyRateCents)) };
}

/**
 * Agrupa pedidos de entrega por motoboy para o fechamento do dia, somando diária fixa + taxas
 * quando os lançamentos do dia são informados, e deixando pedidos sem vínculo por último.
 */
export function groupFeesByMotoboy(
  orders: readonly Order[],
  motoboys?: readonly DailyFeesMotoboyEntry[],
): MotoboyFeesGroup[] {
  const map = new Map<string, MotoboyFeesGroup>();

  for (const order of orders) {
    const hasMotoboy = order.motoboyExpenseTypeId !== null && Boolean(order.motoboyName?.trim() || order.motoboyExpenseTypeId?.trim());
    const key = hasMotoboy
      ? (order.motoboyExpenseTypeId?.trim() || order.motoboyName!.trim().toLowerCase())
      : UNASSIGNED_KEY;
    const label = hasMotoboy ? (order.motoboyName?.trim() || order.motoboyExpenseTypeId!.trim()) : UNASSIGNED_LABEL;

    const existing = map.get(key);
    if (existing) {
      existing.orders.push(order);
      existing.totalFeesCents += order.deliveryFeeCents;
      existing.totalPayoutCents = existing.dailyAmountCents + existing.totalFeesCents;
    } else {
      const daily = hasMotoboy
        ? findDailyAmount(motoboys, order.motoboyExpenseTypeId, label)
        : { found: false, amountCents: 0 };
      map.set(key, {
        key,
        label,
        isUnassigned: !hasMotoboy,
        orders: [order],
        totalFeesCents: order.deliveryFeeCents,
        dailyAmountCents: daily.amountCents,
        totalPayoutCents: daily.amountCents + order.deliveryFeeCents,
        hasDailyEntry: daily.found,
      });
    }
  }

  return [...map.values()].sort((a, b) => {
    if (a.isUnassigned !== b.isUnassigned) return a.isUnassigned ? 1 : -1;
    return a.label.localeCompare(b.label, 'pt-BR');
  });
}
