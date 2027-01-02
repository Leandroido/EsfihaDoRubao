import type { Order } from '@/src/types/order';
import type { PeakBucketRow } from '@/src/types/report';
import { formatCents } from '@/src/utils/currency';
import { buildPeakHoursReport } from '@/src/utils/peakHoursReportMath';

interface PeakHoursReportSectionProps {
  orders: readonly Order[];
}

function PeakTable({ title, firstColumn, rows }: { title: string; firstColumn: string; rows: readonly PeakBucketRow[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
      <div className="border-b border-[#F0EEE8] px-4 py-3">
        <h2 className="text-sm font-bold text-[#1E1916]">{title}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
            <tr>
              <th className="px-4 py-2.5">{firstColumn}</th>
              <th className="px-3 py-2.5 text-right">Pedidos</th>
              <th className="px-3 py-2.5 text-right">Itens / esfirras</th>
              <th className="px-3 py-2.5 text-right">Faturamento</th>
              <th className="px-4 py-2.5 text-right">Tempo médio preparo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EEE8]">
            {rows.map((row) => (
              <tr key={row.key} className={row.isBottleneck ? 'bg-[#FDF2EE]' : ''}>
                <td className="px-4 py-2.5 font-medium text-[#1E1916]">
                  <span>{row.label}</span>
                  {row.isBottleneck && (
                    <span className="ml-2 inline-block rounded-md bg-[#B73116] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      Gargalo
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.ordersCount}</td>
                <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{row.itemsQty}</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(row.revenueCents)}</td>
                <td className={`px-4 py-2.5 text-right font-mono tabular-nums ${row.isBottleneck ? 'font-bold text-[#962610]' : 'text-[#5C534E]'}`}>
                  {row.averagePrepMinutes !== null ? `${row.averagePrepMinutes} min` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Relatório de horários e dias de pico com destaque visual para os gargalos da bancada. */
export function PeakHoursReportSection({ orders }: PeakHoursReportSectionProps) {
  const report = buildPeakHoursReport(orders);

  if (report.totalOrdersCount === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhuma venda encontrada no período</p>
        <p className="mt-1 text-xs text-[#5C534E]">Ajuste a data inicial e final e clique em Gerar relatório.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Pedidos válidos no período</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{report.totalOrdersCount}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Distribuídos por faixa horária e dia da semana</p>
        </div>
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Total de itens / esfirras</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{report.totalItemsQty}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">O selo Gargalo destaca o maior tempo de preparo (ou volume)</p>
        </div>
      </div>

      <PeakTable title="Por faixa de horário" firstColumn="Faixa" rows={report.hourlyRows} />
      <PeakTable title="Por dia da semana" firstColumn="Dia" rows={report.weekdayRows} />
    </div>
  );
}
