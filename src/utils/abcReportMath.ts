import type { AbcClass, AbcProductRow, AbcProductsReport, SoldItemSummary } from '@/src/types/report';

const resolveAbcClass = (previousCumulativePct: number): AbcClass => {
  if (previousCumulativePct < 80) return 'A';
  if (previousCumulativePct < 95) return 'B';
  return 'C';
};

/**
 * Classifica produtos vendidos em Classe A (até 80%), B (80% a 95%) e C (95% a 100%)
 * pela participação acumulada no lucro bruto (ou no faturamento quando não houver custo cadastrado).
 */
export function buildAbcProductsReport(soldItems: readonly SoldItemSummary[]): AbcProductsReport {
  if (soldItems.length === 0) {
    return { basis: 'revenue', totalBasisCents: 0, items: [], counts: { A: 0, B: 0, C: 0 } };
  }

  const positiveProfitTotal = soldItems.reduce(
    (sum, item) => sum + (item.hasCost && item.profitCents !== null && item.profitCents > 0 ? item.profitCents : 0),
    0,
  );
  const basis: 'profit' | 'revenue' = positiveProfitTotal > 0 ? 'profit' : 'revenue';

  const getMetric = (item: SoldItemSummary): number =>
    basis === 'profit'
      ? item.hasCost && item.profitCents !== null ? Math.max(0, item.profitCents) : 0
      : Math.max(0, item.revenueCents);

  const sorted = [...soldItems].sort(
    (a, b) => getMetric(b) - getMetric(a) || b.revenueCents - a.revenueCents || a.productName.localeCompare(b.productName, 'pt-BR'),
  );
  const totalBasisCents = sorted.reduce((sum, item) => sum + getMetric(item), 0);

  let cumulativePct = 0;
  const counts: Record<AbcClass, number> = { A: 0, B: 0, C: 0 };
  const items: AbcProductRow[] = sorted.map((item) => {
    const metric = getMetric(item);
    const sharePct = totalBasisCents > 0 ? (metric / totalBasisCents) * 100 : 0;
    const abcClass = totalBasisCents > 0 ? resolveAbcClass(cumulativePct) : 'C';
    cumulativePct = Math.min(100, cumulativePct + sharePct);
    counts[abcClass] += 1;

    return {
      key: item.key,
      productName: item.productName,
      quantity: item.quantity,
      revenueCents: item.revenueCents,
      profitCents: item.profitCents,
      hasCost: item.hasCost,
      sharePct,
      cumulativePct,
      abcClass,
    };
  });

  return { basis, totalBasisCents, items, counts };
}
