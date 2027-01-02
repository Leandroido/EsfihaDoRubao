import type { AbcClass, SalesPeriodReport } from '@/src/types/report';
import { buildAbcProductsReport } from '@/src/utils/abcReportMath';
import { formatCents } from '@/src/utils/currency';

interface AbcProductsReportSectionProps {
  report: SalesPeriodReport;
}

const CLASS_BADGE_STYLES: Record<AbcClass, string> = {
  A: 'bg-emerald-100 text-emerald-800',
  B: 'bg-amber-100 text-amber-800',
  C: 'bg-[#F0EEE8] text-[#5C534E]',
};

const formatPct = (value: number): string => `${value.toFixed(1).replace('.', ',')}%`;

/** Exibe a Curva ABC dos produtos vendidos no período classificados por lucro bruto acumulado (ou faturamento). */
export function AbcProductsReportSection({ report }: AbcProductsReportSectionProps) {
  const abc = buildAbcProductsReport(report.soldItems);

  if (abc.items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhum item vendido no período</p>
        <p className="mt-1 text-xs text-[#5C534E]">Selecione outro intervalo de datas e gere o relatório novamente.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-emerald-800">Classe A · até 80%</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{abc.counts.A}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Itens campeões / carros-chefe</p>
        </div>
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-amber-800">Classe B · 80% a 95%</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{abc.counts.B}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Itens intermediários</p>
        </div>
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Classe C · 95% a 100%</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{abc.counts.C}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Itens de baixo giro</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EEE8] px-4 py-3">
          <h2 className="text-sm font-bold text-[#1E1916]">Curva ABC de produtos</h2>
          <span className="text-xs font-medium text-[#5C534E]">
            Base: {abc.basis === 'profit' ? 'Lucro bruto' : 'Faturamento (sem custo cadastrado)'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[580px] text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
              <tr>
                <th className="px-4 py-2.5">Classe</th>
                <th className="px-3 py-2.5">Produto</th>
                <th className="px-3 py-2.5 text-right">Qtd.</th>
                <th className="px-3 py-2.5 text-right">Faturamento</th>
                <th className="px-3 py-2.5 text-right">Lucro bruto</th>
                <th className="px-4 py-2.5 text-right">% acumulada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {abc.items.map((row) => (
                <tr key={row.key}>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold ${CLASS_BADGE_STYLES[row.abcClass]}`}>
                      {row.abcClass}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-[#1E1916]">{row.productName}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.quantity}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(row.revenueCents)}</td>
                  <td className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${
                    !row.hasCost || row.profitCents === null
                      ? 'font-sans font-normal text-[#78716C]'
                      : row.profitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]'
                  }`}>
                    {row.hasCost && row.profitCents !== null ? formatCents(row.profitCents) : 'Sem custo'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">
                    {formatPct(row.cumulativePct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
