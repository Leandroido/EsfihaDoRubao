import type { SalesPeriodReport } from '@/src/types/report';
import { formatCents } from '@/src/utils/currency';

interface SoldItemsReportSectionProps {
  report: SalesPeriodReport;
}

/** Exibe o ranking consolidado de itens vendidos no período com quantidade, vendas e lucro. */
export function SoldItemsReportSection({ report }: SoldItemsReportSectionProps) {
  if (report.soldItems.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhum item vendido no período</p>
        <p className="mt-1 text-xs text-[#5C534E]">Selecione outro intervalo de datas e gere o relatório novamente.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EEE8] px-4 py-3">
        <h2 className="text-sm font-bold text-[#1E1916]">Itens vendidos no período</h2>
        <span className="text-xs font-medium text-[#5C534E]">
          {report.totalItemsQty} unidade(s) · {report.soldItems.length} produto(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-xs">
          <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
            <tr>
              <th className="px-4 py-2.5">Produto</th>
              <th className="px-3 py-2.5 text-right">Qtd.</th>
              <th className="px-3 py-2.5 text-right">Vendas</th>
              <th className="px-3 py-2.5 text-right">Custo ingr.</th>
              <th className="px-4 py-2.5 text-right">Lucro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EEE8]">
            {report.soldItems.map((item) => (
              <tr key={item.key}>
                <td className="px-4 py-2.5 font-semibold text-[#1E1916]">{item.productName}</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{item.quantity}</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(item.revenueCents)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">
                  {item.hasCost && item.costCents !== null ? formatCents(item.costCents) : '—'}
                </td>
                <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                  !item.hasCost || item.profitCents === null
                    ? 'font-sans font-normal text-[#78716C]'
                    : item.profitCents >= 0
                      ? 'text-emerald-700'
                      : 'text-[#B73116]'
                }`}>
                  {item.hasCost && item.profitCents !== null ? formatCents(item.profitCents) : 'Sem ingredientes'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-[#E6E2DC] bg-[#FAF9F6] font-bold text-[#1E1916]">
            <tr>
              <td className="px-4 py-2.5">Total dos itens</td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums">{report.totalItemsQty}</td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCents(report.itemsRevenueCents)}</td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCents(report.totalCostCents)}</td>
              <td className={`px-4 py-2.5 text-right font-mono tabular-nums ${report.totalProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]'}`}>
                {formatCents(report.totalProfitCents)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
