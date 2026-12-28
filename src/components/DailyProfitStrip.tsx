import { Pencil } from 'lucide-react';
import type { DailyProfitSummary } from '@/src/types/expense';
import { formatCents } from '@/src/utils/currency';

interface DailyProfitStripProps {
  profitSummary: DailyProfitSummary;
  onOpenExpenses: () => void;
}

/** Faixa única de administrador com lucro bruto, gastos do dia (com edição rápida) e lucro líquido. */
export function DailyProfitStrip({ profitSummary, onOpenExpenses }: DailyProfitStripProps) {
  const { grossProfitCents, totalExpensesCents, netProfitCents, hasCostData } = profitSummary;
  const grossTone = hasCostData ? (grossProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';
  const netTone = hasCostData ? (netProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';

  return (
    <div className="mt-3 flex items-center justify-between rounded-xl border border-[#E6E2DC] bg-white px-3.5 py-2.5 sm:px-4">
      <div className="grid w-full grid-cols-3 gap-3 sm:gap-6">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#5C534E]">Lucro bruto</p>
          <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${grossTone}`}>
            {hasCostData ? formatCents(grossProfitCents) : '—'}
          </p>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <span className="text-[11px] font-semibold text-[#5C534E]">Gastos do dia</span>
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
          <p className="mt-0.5 font-mono text-sm font-bold text-[#1E1916] tabular-nums sm:text-base">
            {formatCents(totalExpensesCents)}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#5C534E]">Lucro líquido</p>
          <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${netTone}`}>
            {hasCostData ? formatCents(netProfitCents) : '—'}
          </p>
        </div>
      </div>
    </div>
  );
}
