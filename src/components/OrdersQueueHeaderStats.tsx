import { Printer } from 'lucide-react';
import { formatCents } from '@/src/utils/currency';

interface OrdersQueueHeaderStatsProps {
  selectedDate: string;
  itemsTotalCents: number;
  feesTotalCents: number;
  dailyTotalCents: number;
  onDateChange: (dateIso: string) => void;
  onOpenFeesReport: () => void;
}

/** Barra de resumo de itens, taxas e total do topo da Fila do Dia com seletor de data. */
export function OrdersQueueHeaderStats({
  selectedDate, itemsTotalCents, feesTotalCents, dailyTotalCents, onDateChange, onOpenFeesReport,
}: OrdersQueueHeaderStatsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E]">
        <span>Itens:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(itemsTotalCents)}</span>
      </div>
      <button
        type="button"
        onClick={onOpenFeesReport}
        title="Visualizar e imprimir taxas do dia"
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]"
      >
        <Printer className="h-3.5 w-3.5 shrink-0 text-[#B73116]" />
        <span>Taxas:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(feesTotalCents)}</span>
      </button>
      <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E]">
        <span>Total:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(dailyTotalCents)}</span>
      </div>
      <input
        type="date"
        aria-label="Data da fila"
        value={selectedDate}
        onChange={(e) => onDateChange(e.target.value)}
        className="min-h-[40px] max-w-full rounded-xl border border-[#E6E2DC] bg-white px-2.5 text-xs font-semibold text-[#1E1916] focus:border-[#B73116] focus:outline-none sm:px-3 sm:text-sm"
      />
    </div>
  );
}
