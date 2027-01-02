import type { DeliveryRegion, DeliveryZone } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import type { NeighborhoodPeriodReport, NeighborhoodReportRow } from '@/src/types/report';
import { calculateDurationMinutes } from './prepTimeMath';
import { canonicalizeZoneName, findZoneByNeighborhood } from './zoneLookup';

/** Rótulos legíveis das regiões de entrega cadastradas. */
export const DELIVERY_REGION_LABELS: Record<DeliveryRegion, string> = {
  centro: 'Centro',
  norte: 'Norte',
  sul: 'Sul',
  oeste: 'Oeste',
};

interface NeighborhoodAcc {
  row: NeighborhoodReportRow;
  deliveryMinutesSum: number;
}

const pct = (part: number, total: number): number => (total > 0 ? (part / total) * 100 : 0);

/**
 * Consolida o comparativo Delivery vs. Retirada e o ranking de bairros com região,
 * taxas totais, tempo médio real (dispatchedAt -> deliveredAt) e tempo estimado cadastrado.
 */
export function buildNeighborhoodReport(
  orders: readonly Order[],
  zones: readonly DeliveryZone[] = [],
): NeighborhoodPeriodReport {
  let deliveryCount = 0;
  let deliveryRevenueCents = 0;
  let pickupCount = 0;
  let pickupRevenueCents = 0;
  const map = new Map<string, NeighborhoodAcc>();

  for (const order of orders) {
    if (order.status === 'cancelado') continue;
    const total = Math.trunc(order.totalCents);
    if (order.fulfillmentType === 'retirada') {
      pickupCount += 1;
      pickupRevenueCents += total;
      continue;
    }

    deliveryCount += 1;
    deliveryRevenueCents += total;

    const rawName = order.address.neighborhood.trim() || 'Sem bairro';
    const matchedZone = findZoneByNeighborhood(zones, rawName);
    const key = matchedZone ? `zone:${matchedZone.id}` : canonicalizeZoneName(rawName) || 'sem-bairro';
    const existing = map.get(key);
    const estimated =
      typeof matchedZone?.estimatedDeliveryMinutes === 'number' && matchedZone.estimatedDeliveryMinutes > 0
        ? matchedZone.estimatedDeliveryMinutes
        : null;

    const acc: NeighborhoodAcc = existing ?? {
      row: {
        key,
        neighborhood: matchedZone?.neighborhood ?? rawName,
        region: matchedZone?.region ?? null,
        ordersCount: 0,
        deliveryFeesCents: 0,
        averageDeliveryMinutes: null,
        deliverySamplesCount: 0,
        estimatedDeliveryMinutes: estimated,
      },
      deliveryMinutesSum: 0,
    };

    acc.row.ordersCount += 1;
    acc.row.deliveryFeesCents += Math.max(0, Math.trunc(order.deliveryFeeCents));
    const minutes = calculateDurationMinutes(order.dispatchedAt, order.deliveredAt);
    if (minutes !== null) {
      acc.deliveryMinutesSum += minutes;
      acc.row.deliverySamplesCount += 1;
    }
    map.set(key, acc);
  }

  const totalOrdersCount = deliveryCount + pickupCount;
  const neighborhoods = [...map.values()]
    .map(({ row, deliveryMinutesSum }) => ({
      ...row,
      averageDeliveryMinutes: row.deliverySamplesCount > 0 ? Math.round(deliveryMinutesSum / row.deliverySamplesCount) : null,
    }))
    .sort((a, b) => b.ordersCount - a.ordersCount || b.deliveryFeesCents - a.deliveryFeesCents || a.neighborhood.localeCompare(b.neighborhood, 'pt-BR'));

  return {
    totalOrdersCount,
    delivery: { count: deliveryCount, sharePct: pct(deliveryCount, totalOrdersCount), revenueCents: deliveryRevenueCents },
    pickup: { count: pickupCount, sharePct: pct(pickupCount, totalOrdersCount), revenueCents: pickupRevenueCents },
    neighborhoods,
  };
}
