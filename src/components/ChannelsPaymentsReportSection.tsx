import type { Order } from '@/src/types/order';
import { buildChannelsAndPaymentsReport, PAYMENT_METHOD_ORDER } from '@/src/utils/channelsReportMath';
import { formatCents } from '@/src/utils/currency';
import { ORDER_CHANNEL_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

interface ChannelsPaymentsReportSectionProps {
  orders: readonly Order[];
}

const formatRetained = (cents: number): string => {
  if (cents > 0) return `-${formatCents(cents)}`;
  if (cents < 0) return `+${formatCents(Math.abs(cents))}`;
  return formatCents(0);
};

/** Relatório de desempenho por canal (Loja, 99, iFood) e consolidado recebido por meio de pagamento. */
export function ChannelsPaymentsReportSection({ orders }: ChannelsPaymentsReportSectionProps) {
  const report = buildChannelsAndPaymentsReport(orders);

  if (report.totals.ordersCount === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhuma venda encontrada no período</p>
        <p className="mt-1 text-xs text-[#5C534E]">Ajuste a data inicial e final e clique em Gerar relatório.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="border-b border-[#F0EEE8] px-4 py-3">
          <h2 className="text-sm font-bold text-[#1E1916]">Desempenho por canal</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
              <tr>
                <th className="px-4 py-2.5">Canal</th>
                <th className="px-3 py-2.5 text-right">Pedidos</th>
                <th className="px-3 py-2.5 text-right">Fat. bruto</th>
                <th className="px-3 py-2.5 text-right">Descontos / repasses</th>
                <th className="px-3 py-2.5 text-right">Receita líquida</th>
                <th className="px-4 py-2.5 text-right">Ticket médio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {report.channels.map((row) => (
                <tr key={row.channel}>
                  <td className="px-4 py-2.5 font-medium text-[#1E1916]">{ORDER_CHANNEL_LABELS[row.channel]}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.ordersCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(row.grossRevenueCents)}</td>
                  <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${row.retainedOrDiscountCents > 0 ? 'text-[#B73116]' : row.retainedOrDiscountCents < 0 ? 'text-emerald-700' : 'text-[#5C534E]'}`}>
                    {formatRetained(row.retainedOrDiscountCents)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(row.netRevenueCents)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(row.averageTicketCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-[#E6E2DC] bg-[#FAF9F6] font-semibold">
              <tr>
                <td className="px-4 py-2.5 text-[#1E1916]">Total</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{report.totals.ordersCount}</td>
                <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(report.totals.grossRevenueCents)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatRetained(report.totals.retainedOrDiscountCents)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-[#1E1916] tabular-nums">{formatCents(report.totals.netRevenueCents)}</td>
                <td className="px-4 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(report.totals.averageTicketCents)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1E1916]">Por meio de pagamento</h2>
          <p className="font-mono text-xs font-semibold text-[#5C534E] tabular-nums">
            Total consolidado: <span className="text-[#1E1916]">{formatCents(report.totalReceivedCents)}</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {PAYMENT_METHOD_ORDER.map((method) => (
            <div key={method} className="rounded-xl border border-[#F0EEE8] bg-[#FAF9F6] px-3 py-2.5">
              <p className="text-[11px] font-semibold text-[#5C534E]">{PAYMENT_METHOD_LABELS[method]}</p>
              <p className="mt-0.5 font-mono text-base font-bold text-[#1E1916] tabular-nums">{formatCents(report.paymentTotals[method])}</p>
              <p className="mt-0.5 text-[10px] text-[#78716C]">{report.paymentCounts[method]} pedido(s)</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-[#5C534E]">
          Em pedidos 99/iFood pagos em dinheiro na entrega, o total em Dinheiro considera o valor cobrado do cliente na entrega.
        </p>
      </div>
    </div>
  );
}
