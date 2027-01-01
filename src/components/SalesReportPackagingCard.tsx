import { Package } from 'lucide-react';
import type { PackagingUsageSummary } from '@/src/types/report';
import { formatCents } from '@/src/utils/currency';
import { PACKAGING_CATEGORY_LABELS } from './PackagingRuleFormModal';

interface SalesReportPackagingCardProps {
  usage: PackagingUsageSummary[];
  totalPackagingCostCents: number;
}

/** Resume o consumo de embalagens por tipo e categoria no período para controle de estoque e custo. */
export function SalesReportPackagingCard({ usage, totalPackagingCostCents }: SalesReportPackagingCardProps) {
  if (usage.length === 0 && totalPackagingCostCents <= 0) return null;
  const totalBoxes = usage.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <section aria-label="Consumo de embalagens no período" className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-[#B73116]" />
          <h2 className="text-sm font-bold text-[#1E1916]">Consumo de Embalagens no Período</h2>
        </div>
        <p className="text-xs text-[#5C534E]">
          <strong className="font-mono text-[#1E1916]">{totalBoxes}</strong> un. utilizadas
          <span className="mx-1.5" aria-hidden="true">·</span>
          <strong className="font-mono text-[#B73116] tabular-nums">{formatCents(totalPackagingCostCents)}</strong>
        </p>
      </div>

      {usage.length === 0 ? (
        <p className="mt-2 text-xs text-[#5C534E]">Sem detalhamento de embalagens gravado nos pedidos deste período.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[360px] text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
              <tr>
                <th className="px-3 py-2">Embalagem</th>
                <th className="px-3 py-2">Categoria</th>
                <th className="px-3 py-2 text-right">Qtd. usada</th>
                <th className="px-3 py-2 text-right">Custo total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {usage.map((item) => (
                <tr key={item.ruleId}>
                  <td className="px-3 py-2 font-medium text-[#1E1916]">{item.name}</td>
                  <td className="px-3 py-2 text-[#5C534E]">{PACKAGING_CATEGORY_LABELS[item.category]}</td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-[#1E1916] tabular-nums">{item.quantity}</td>
                  <td className="px-3 py-2 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(item.totalCostCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
