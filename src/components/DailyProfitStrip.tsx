import { Pencil } from 'lucide-react';
import type { DailyProfitSummary } from '@/src/types/expense';
import { formatCents } from '@/src/utils/currency';

interface DailyProfitStripProps {
  profitSummary: DailyProfitSummary;
  onOpenExpenses: () => void;
}

/** Faixa compacta de administrador com lucro bruto, gastos do dia (com edição rápida) e lucro líquido. */
export function DailyProfitStrip({ profitSummary, onOpenExpenses }: DailyProfitStripProps) {
  const { grossProfitCents, totalExpensesCents, netProfitCents, hasCostData } = profitSummary;
  const grossTone = hasCostData ? (grossProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';
  const netTone = hasCostData ? (netProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';

  return (
    <div
      aria-label="Resumo financeiro do dia"
      className="inline-flex min-h-[38px] flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 py-1 text-[11px] text-[#5C534E]"
    >
      <div className="inline-flex items-center gap-1">
        <span className="font-medium">Lucro bruto</span>
        <span className={`font-mono font-bold tabular-nums ${grossTone}`}>
          {hasCostData ? formatCents(grossProfitCents) : '—'}
        </span>
      </div>

      <div className="inline-flex items-center gap-1">
        <span className="font-medium">Gastos do dia</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">
          {formatCents(totalExpensesCents)}
        </span>
        <button
          type="button"
          onClick={onOpenExpenses}
          title="Editar gastos do dia"
          aria-label="Editar gastos do dia"
          className="inline-flex h-4 w-4 items-center justify-center rounded text-[#78716C] transition-colors hover:text-[#B73116]"
        >
          <Pencil className="h-3 w-3" />
        </button>
      </div>

      <div className="inline-flex items-center gap-1">
        <span className="font-medium">Lucro líquido</span>
        <span className={`font-mono font-bold tabular-nums ${netTone}`}>
          {hasCostData ? formatCents(netProfitCents) : '—'}
        </span>
      </div>
    </div>
  );
}
