import type { Order } from '@/src/types/order';

/** Grupo de entregas e subtotal de taxas pertencentes a um motoboy do dia. */
export interface MotoboyFeesGroup {
  key: string;
  label: string;
  isUnassigned: boolean;
  orders: Order[];
  totalFeesCents: number;
}

const UNASSIGNED_KEY = '__sem_motoboy__';
const UNASSIGNED_LABEL = 'Sem motoboy vinculado';

/**
 * Agrupa pedidos de entrega por motoboy para o relatório de taxas do dia,
 * ordenando motoboys por nome e deixando pedidos sem vínculo por último.
 */
export function groupFeesByMotoboy(orders: readonly Order[]): MotoboyFeesGroup[] {
  const map = new Map<string, MotoboyFeesGroup>();

  for (const order of orders) {
    const hasMotoboy = Boolean(order.motoboyName?.trim());
    const key = hasMotoboy
      ? (order.motoboyExpenseTypeId?.trim() || order.motoboyName!.trim().toLowerCase())
      : UNASSIGNED_KEY;
    const label = hasMotoboy ? order.motoboyName!.trim() : UNASSIGNED_LABEL;

    const existing = map.get(key);
    if (existing) {
      existing.orders.push(order);
      existing.totalFeesCents += order.deliveryFeeCents;
    } else {
      map.set(key, {
        key,
        label,
        isUnassigned: !hasMotoboy,
        orders: [order],
        totalFeesCents: order.deliveryFeeCents,
      });
    }
  }

  return [...map.values()].sort((a, b) => {
    if (a.isUnassigned !== b.isUnassigned) return a.isUnassigned ? 1 : -1;
    return a.label.localeCompare(b.label, 'pt-BR');
  });
}
