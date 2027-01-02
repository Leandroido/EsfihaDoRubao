import type { DeliveryZone } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { buildNeighborhoodReport, DELIVERY_REGION_LABELS } from '@/src/utils/neighborhoodReportMath';

interface NeighborhoodReportSectionProps {
  orders: readonly Order[];
  zones?: readonly DeliveryZone[];
}

const formatPct = (value: number): string => `${value.toFixed(1).replace('.', ',')}%`;

/** Relatório de logística: comparativo Delivery vs. Retirada e ranking de bairros com tempo real e cadastrado. */
export function NeighborhoodReportSection({ orders, zones = [] }: NeighborhoodReportSectionProps) {
  const report = buildNeighborhoodReport(orders, zones);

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
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-[#5C534E]">Delivery</p>
            <span className="font-mono text-xs font-bold text-[#B73116] tabular-nums">{formatPct(report.delivery.sharePct)}</span>
          </div>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.delivery.revenueCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{report.delivery.count} pedido(s) válido(s)</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F0EEE8]">
            <div className="h-full rounded-full bg-[#B73116]" style={{ width: `${Math.min(100, report.delivery.sharePct)}%` }} />
          </div>
        </div>
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-[#5C534E]">Retirada no Balcão</p>
            <span className="font-mono text-xs font-bold text-[#1E1916] tabular-nums">{formatPct(report.pickup.sharePct)}</span>
          </div>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.pickup.revenueCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{report.pickup.count} pedido(s) válido(s)</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F0EEE8]">
            <div className="h-full rounded-full bg-[#1E1916]" style={{ width: `${Math.min(100, report.pickup.sharePct)}%` }} />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="border-b border-[#F0EEE8] px-4 py-3">
          <h2 className="text-sm font-bold text-[#1E1916]">Ranking de bairros</h2>
          <p className="mt-0.5 text-[11px] text-[#5C534E]">Tempos reais acima do cadastrado aparecem destacados para revisão de prazo ou taxa.</p>
        </div>
        {report.neighborhoods.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-[#5C534E]">Nenhuma entrega realizada no período selecionado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
                <tr>
                  <th className="px-4 py-2.5">Bairro</th>
                  <th className="px-3 py-2.5">Região</th>
                  <th className="px-3 py-2.5 text-right">Pedidos</th>
                  <th className="px-3 py-2.5 text-right">Total em taxas</th>
                  <th className="px-3 py-2.5 text-right">Tempo real</th>
                  <th className="px-4 py-2.5 text-right">Tempo cad.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8]">
                {report.neighborhoods.map((row) => {
                  const isLate =
                    row.averageDeliveryMinutes !== null &&
                    row.estimatedDeliveryMinutes !== null &&
                    row.averageDeliveryMinutes > row.estimatedDeliveryMinutes;
                  return (
                    <tr key={row.key}>
                      <td className="px-4 py-2.5 font-medium text-[#1E1916]">{row.neighborhood}</td>
                      <td className="px-3 py-2.5 text-[#5C534E]">{row.region ? DELIVERY_REGION_LABELS[row.region] : '—'}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.ordersCount}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(row.deliveryFeesCents)}</td>
                      <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${isLate ? 'font-bold text-[#B73116]' : 'text-[#5C534E]'}`}>
                        {row.averageDeliveryMinutes !== null ? `${row.averageDeliveryMinutes} min` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">
                        {row.estimatedDeliveryMinutes !== null ? `${row.estimatedDeliveryMinutes} min` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
