import { describe, expect, it } from 'vitest';
import type { SoldItemSummary } from '@/src/types/report';
import { buildAbcProductsReport } from './abcReportMath';

const item = (key: string, productName: string, revenueCents: number, profitCents: number | null): SoldItemSummary => ({
  key,
  productId: key,
  productName,
  quantity: 10,
  revenueCents,
  costCents: profitCents !== null ? revenueCents - profitCents : null,
  profitCents,
  hasCost: profitCents !== null,
});

describe('buildAbcProductsReport', () => {
  it('classifica em A (até 80%), B (80%-95%) e C (95%-100%) por lucro bruto acumulado', () => {
    const report = buildAbcProductsReport([
      item('p3', 'Esfiha Doce', 1000, 500),
      item('p1', 'Esfiha Carne', 10000, 7500),
      item('p2', 'Esfiha Queijo', 4000, 2000),
    ]);

    expect(report.basis).toBe('profit');
    expect(report.totalBasisCents).toBe(10000);
    expect(report.counts).toEqual({ A: 2, B: 0, C: 1 });
    expect(report.items.map((i) => ({ name: i.productName, cls: i.abcClass, cum: i.cumulativePct }))).toEqual([
      { name: 'Esfiha Carne', cls: 'A', cum: 75 },
      { name: 'Esfiha Queijo', cls: 'A', cum: 95 },
      { name: 'Esfiha Doce', cls: 'C', cum: 100 },
    ]);
  });

  it('usa classe B para item iniciado entre 80% e 95% e cai para faturamento quando não há custo', () => {
    const profitReport = buildAbcProductsReport([
      item('p1', 'Carne', 10000, 8200),
      item('p2', 'Queijo', 2000, 1400),
      item('p3', 'Frango', 1500, 400),
    ]);
    expect(profitReport.items.map((i) => i.abcClass)).toEqual(['A', 'B', 'C']);

    const revReport = buildAbcProductsReport([
      item('b1', 'Guaraná', 8500, null),
      item('b2', 'Água', 1000, null),
      item('b3', 'Suco', 500, null),
    ]);
    expect(revReport.basis).toBe('revenue');
    expect(revReport.items.map((i) => i.abcClass)).toEqual(['A', 'B', 'C']);
    expect(buildAbcProductsReport([]).items).toEqual([]);
  });
});
