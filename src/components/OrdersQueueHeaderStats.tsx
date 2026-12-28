import { Printer } from 'lucide-react';
import { formatCents } from '@/src/utils/currency';

interface OrdersQueueHeaderStatsProps {
  selectedDate: string;
  salesWithoutFeesCents: number;
  feesTotalCents: number;
  dailyTotalCents: number;
  completedOrdersCount: number;
  completedTotalCents: number;
  totalOrdersCount: number;
  onDateChange: (dateIso: string) => void;
  onOpenFeesReport: () => void;
}

/** Barra de resumo do topo da Fila de Pedidos: pedidos/concluídos e seus valores, sem taxas, taxas e total. */
export function OrdersQueueHeaderStats({
  selectedDate, salesWithoutFeesCents, feesTotalCents, dailyTotalCents, completedOrdersCount, completedTotalCents, totalOrdersCount, onDateChange, onOpenFeesReport,
}: OrdersQueueHeaderStatsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        title="Pedidos ativos / pedidos concluídos no dia e seus respectivos valores totais (exceto cancelados)"
        className="inline-flex min-h-[40px] flex-wrap items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 py-1 text-xs font-semibold text-[#5C534E]"
      >
        <span>Pedidos/Concluídos:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{totalOrdersCount}/{completedOrdersCount}</span>
        <span className="text-[#A8A29E]" aria-hidden="true">·</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(dailyTotalCents)} / {formatCents(completedTotalCents)}</span>
      </div>
      <div
        title="Soma dos valores vendidos sem as taxas de entrega (Total - Taxas)"
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E]"
      >
        <span>Sem taxas:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(salesWithoutFeesCents)}</span>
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
