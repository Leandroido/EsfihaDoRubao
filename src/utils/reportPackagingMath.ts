import type { Order } from '@/src/types/order';
import type { PackagingUsageSummary } from '@/src/types/report';

/**
 * Soma o consumo de embalagens (`packagingBreakdown`) de um pedido no mapa acumulado do período
 * e retorna o custo total de embalagem do pedido em centavos.
 */
export function mergeOrderPackagingUsage(map: Map<string, PackagingUsageSummary>, order: Order): number {
  const breakdown = Array.isArray(order.packagingBreakdown) ? order.packagingBreakdown : [];
  let breakdownTotal = 0;

  for (const entry of breakdown) {
    const qty = Math.max(0, Math.trunc(Number.isFinite(entry.quantity) ? entry.quantity : 0));
    const cost = Math.max(0, Math.trunc(Number.isFinite(entry.totalCostCents) ? entry.totalCostCents : 0));
    if (qty <= 0) continue;
    breakdownTotal += cost;
    const prev = map.get(entry.ruleId);
    if (prev) {
      prev.quantity += qty;
      prev.totalCostCents += cost;
      continue;
    }
    map.set(entry.ruleId, {
      ruleId: entry.ruleId,
      name: entry.name,
      category: entry.category,
      maxUnits: entry.maxUnits,
      quantity: qty,
      totalCostCents: cost,
    });
  }

  if (typeof order.packagingCostCents === 'number' && Number.isFinite(order.packagingCostCents) && order.packagingCostCents >= 0) {
    return Math.trunc(order.packagingCostCents);
  }
  return breakdownTotal;
}

/** Ordena o consumo de embalagens do período pela maior quantidade utilizada. */
export function sortPackagingUsage(map: Map<string, PackagingUsageSummary>): PackagingUsageSummary[] {
  return [...map.values()].sort(
    (a, b) => b.quantity - a.quantity || b.totalCostCents - a.totalCostCents || a.name.localeCompare(b.name, 'pt-BR'),
  );
}
