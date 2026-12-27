import { Wallet } from 'lucide-react';
import type { DailyProfitSummary } from '@/src/types/expense';
import { formatCents } from '@/src/utils/currency';

interface DailyProfitStripProps {
  profitSummary: DailyProfitSummary;
  onOpenExpenses: () => void;
}

/** Faixa única de administrador com lucro bruto, gastos, lucro líquido e botão para incluir gastos. */
export function DailyProfitStrip({ profitSummary, onOpenExpenses }: DailyProfitStripProps) {
  const { grossProfitCents, totalExpensesCents, netProfitCents, hasCostData } = profitSummary;
  const grossTone = hasCostData ? (grossProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';
  const netTone = hasCostData ? (netProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E2DC] bg-white px-3.5 py-2.5 sm:px-4">
      <div className="grid flex-1 grid-cols-3 gap-3 sm:gap-6">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#5C534E]">Lucro bruto</p>
          <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums sm:text-base ${grossTone}`}>
            {hasCostData ? formatCents(grossProfitCents) : '—'}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#5C534E]">Gastos do dia</p>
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

      <button
        type="button"
        onClick={onOpenExpenses}
        title="Lançar ou editar gastos do dia"
        className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#B73116]/30 bg-[#FDF2EE] px-3.5 text-xs font-bold text-[#B73116] transition-colors hover:border-[#B73116] hover:bg-[#B73116] hover:text-white sm:w-auto"
      >
        <Wallet className="h-3.5 w-3.5 shrink-0" />
        <span>Incluir gastos</span>
      </button>
    </div>
  );
}
