import { Pencil, Power } from 'lucide-react';
import type { DailyProfitSummary } from '@/src/types/staff';
import { formatCents } from '@/src/utils/currency';

interface DailyProfitStripProps {
  profitSummary: DailyProfitSummary;
  onOpenStaff: () => void;
  onCloseShift?: () => void;
}

/** Faixa compacta de administrador com lucro bruto, equipe, lucro líquido e ação de encerrar serviço. */
export function DailyProfitStrip({ profitSummary, onOpenStaff, onCloseShift }: DailyProfitStripProps) {
  const { grossProfitCents, totalStaffCostCents, netProfitCents, hasCostData } = profitSummary;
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
        <span className="font-medium">Equipe</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">
          {formatCents(totalStaffCostCents)}
        </span>
        <button
          type="button"
          onClick={onOpenStaff}
          title="Editar equipe do dia"
          aria-label="Editar equipe do dia"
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

      {onCloseShift && (
        <button
          type="button"
          onClick={onCloseShift}
          className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#B73116]/30 bg-white px-2.5 text-[11px] font-bold text-[#B73116] transition-colors hover:bg-[#FDF2EE]"
        >
          <Power className="h-3 w-3" aria-hidden="true" />
          Encerrar Serviço
        </button>
      )}
    </div>
  );
}
