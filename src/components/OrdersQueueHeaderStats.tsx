import { CheckCircle2, Clock, PackageCheck, Printer, Users } from 'lucide-react';
import { formatCents } from '@/src/utils/currency';
import { DEFAULT_PREP_STAFF_COUNT } from '@/src/utils/prepTimeMath';

interface OrdersQueueHeaderStatsProps {
  selectedDate: string; salesWithoutFeesCents: number; feesTotalCents: number; totalSoldCents?: number;
  queuePrepMinutes?: number; prepStaffCount?: number; canEditStaff?: boolean;
  totalOrdersCount: number; greenCount: number; yellowCount: number; redCount: number;
  readyOrdersCount?: number; completedOrdersCount: number;
  onDateChange: (dateIso: string) => void; onOpenFeesReport: () => void;
  onChangePrepStaffCount?: (count: number) => void;
}

/** Barra de resumo do topo da Fila de Pedidos: contadores, tempo de cozinha, bancada, valores e data. */
export function OrdersQueueHeaderStats({
  selectedDate, salesWithoutFeesCents, feesTotalCents, totalSoldCents, queuePrepMinutes = 0,
  prepStaffCount = DEFAULT_PREP_STAFF_COUNT, canEditStaff = false,
  totalOrdersCount, greenCount, yellowCount, redCount, readyOrdersCount = 0, completedOrdersCount,
  onDateChange, onOpenFeesReport, onChangePrepStaffCount,
}: OrdersQueueHeaderStatsProps) {
  const resolvedTotalSoldCents = totalSoldCents ?? (salesWithoutFeesCents + feesTotalCents);
  const staffOptions = prepStaffCount > 3 ? [1, 2, 3, prepStaffCount] : [1, 2, 3];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Painel de pedidos do dia"
        className="inline-flex min-h-[40px] flex-wrap items-center divide-x divide-[#F0EEE8] rounded-xl border border-[#E6E2DC] bg-white text-xs font-semibold text-[#5C534E]"
      >
        <div
          title="Total de pedidos do dia (exceto cancelados)"
          aria-label={`Total: ${totalOrdersCount}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5"
        >
          <span>Total</span>
          <span className="font-mono text-sm font-bold text-[#1E1916] tabular-nums">{totalOrdersCount}</span>
        </div>
        <div
          title="Em andamento até 30 min"
          aria-label={`Verde (até 30 min): ${greenCount}`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
          <span className="text-[11px] font-medium text-emerald-800" aria-hidden="true">≤30m</span>
          <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">{greenCount}</span>
        </div>
        <div
          title="Em andamento de 31 a 60 min"
          aria-label={`Amarelo (31 a 60 min): ${yellowCount}`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
          <span className="text-[11px] font-medium text-amber-800" aria-hidden="true">31–60m</span>
          <span className="font-mono text-sm font-bold text-amber-700 tabular-nums">{yellowCount}</span>
        </div>
        <div
          title="Em andamento há mais de 1 hora"
          aria-label={`Vermelho (mais de 1h): ${redCount}`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" aria-hidden="true" />
          <span className="text-[11px] font-medium text-red-800" aria-hidden="true">&gt;1h</span>
          <span className="font-mono text-sm font-bold text-red-700 tabular-nums">{redCount}</span>
        </div>
        <div
          title="Pedidos prontos"
          aria-label={`Pedidos prontos: ${readyOrdersCount}`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5"
        >
          <PackageCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
          <span className="font-mono text-sm font-bold text-teal-700 tabular-nums">{readyOrdersCount}</span>
        </div>
        <div
          title="Pedidos concluídos no dia"
          aria-label={`Concluídos: ${completedOrdersCount}`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span className="text-[11px] font-medium text-[#5C534E]" aria-hidden="true">OK</span>
          <span className="font-mono text-sm font-bold text-[#1E1916] tabular-nums">{completedOrdersCount}</span>
        </div>
      </div>
      <div
        title="Tempo estimado de cozinha para preparar os pedidos em preparo"
        aria-label={`Tempo estimado de preparo da fila: ${queuePrepMinutes} min`}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-2.5 text-xs font-semibold text-[#5C534E]"
      >
        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span className="text-[11px] font-medium">Preparo:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{queuePrepMinutes} min</span>
      </div>
      <div
        role="group"
        aria-label="Pessoas na bancada"
        title={canEditStaff ? 'Ajustar pessoas na bancada em tempo real' : 'Somente administradores podem alterar a equipe da bancada'}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-2.5 text-xs font-semibold text-[#5C534E]"
      >
        <Users className="h-3.5 w-3.5 shrink-0 text-[#B73116]" aria-hidden="true" />
        <span className="text-[11px] font-medium">Bancada:</span>
        <div className="inline-flex items-center gap-1">
          {staffOptions.map((n) => {
            const active = prepStaffCount === n;
            return (
              <button
                key={n} type="button" aria-pressed={active} aria-label={`${n} ${n === 1 ? 'pessoa' : 'pessoas'} na bancada`}
                disabled={!canEditStaff || !onChangePrepStaffCount}
                onClick={() => { if (!active) onChangePrepStaffCount?.(n); }}
                className={`min-h-[28px] min-w-[28px] rounded-lg px-2 font-mono text-xs font-bold transition-colors disabled:opacity-60 ${active ? 'bg-[#B73116] text-white' : 'bg-[#FAF9F6] text-[#5C534E] hover:bg-[#FDF2EE] hover:text-[#B73116]'}`}
              >
                {n}
              </button>
            );
          })}
        </div>
      </div>
      <div
        title="Soma dos valores vendidos sem as taxas de entrega (Total - Taxas)"
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E]"
      >
        <span>Sem taxas:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(salesWithoutFeesCents)}</span>
      </div>
      <button
        type="button" onClick={onOpenFeesReport} title="Visualizar e imprimir taxas do dia"
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]"
      >
        <Printer className="h-3.5 w-3.5 shrink-0 text-[#B73116]" />
        <span>Taxas:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(feesTotalCents)}</span>
      </button>
      <div
        title="Soma total vendida no dia (exceto cancelados)" aria-label={`Total vendido: ${formatCents(resolvedTotalSoldCents)}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E]"
      >
        <span>Total vendido:</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(resolvedTotalSoldCents)}</span>
      </div>
      <input
        type="date" aria-label="Data da fila" value={selectedDate} onChange={(e) => onDateChange(e.target.value)}
        className="min-h-[40px] max-w-full rounded-xl border border-[#E6E2DC] bg-white px-2.5 text-xs font-semibold text-[#1E1916] focus:border-[#B73116] focus:outline-none sm:px-3 sm:text-sm"
      />
    </div>
  );
}
