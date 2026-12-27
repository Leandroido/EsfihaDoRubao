import type { PaymentMethod } from '@/src/types/order';
import type { SalesPeriodReport } from '@/src/types/report';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';
import { PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

interface SalesReportSectionProps {
  report: SalesPeriodReport;
}

const PAYMENT_KEYS: PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo'];

/** Exibe indicadores consolidados de vendas, custos de ingredientes, lucro e detalhamento diário. */
export function SalesReportSection({ report }: SalesReportSectionProps) {
  if (report.ordersCount === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhuma venda encontrada no período</p>
        <p className="mt-1 text-xs text-[#5C534E]">Ajuste a data inicial e final e clique em Gerar relatório.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Vendas no período</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.totalRevenueCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">
            Itens {formatCents(report.itemsRevenueCents)} · Entregas {formatCents(report.deliveryFeeCents)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Custo (ingredientes)</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.totalCostCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">
            {report.itemsWithCostQty} de {report.totalItemsQty} un. com ingredientes
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Lucro estimado</p>
          <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${report.totalProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]'}`}>
            {formatCents(report.totalProfitCents)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Sobre itens com ingredientes (sem taxa entrega)</p>
        </div>

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Pedidos e ticket médio</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.averageTicketCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">
            {report.ordersCount} pedido(s) · {report.deliveryCount} delivery · {report.pickupCount} retirada
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
        <h2 className="text-xs font-bold tracking-wide text-[#5C534E] uppercase">Por forma de pagamento</h2>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {PAYMENT_KEYS.map((method) => (
            <div key={method} className="rounded-xl bg-[#FAF9F6] px-3 py-2">
              <p className="text-[11px] font-medium text-[#5C534E]">{PAYMENT_METHOD_LABELS[method]}</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-[#1E1916] tabular-nums">{formatCents(report.paymentTotals[method])}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="border-b border-[#F0EEE8] px-4 py-3">
          <h2 className="text-sm font-bold text-[#1E1916]">Vendas e lucro por dia</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
              <tr>
                <th className="px-4 py-2.5">Data</th>
                <th className="px-3 py-2.5 text-right">Pedidos</th>
                <th className="px-3 py-2.5 text-right">Vendas</th>
                <th className="px-3 py-2.5 text-right">Custo ingr.</th>
                <th className="px-4 py-2.5 text-right">Lucro est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {report.dailyRows.map((day) => (
                <tr key={day.dateIso}>
                  <td className="px-4 py-2.5 font-medium text-[#1E1916]">{formatDateBr(day.dateIso)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{day.ordersCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(day.revenueCents)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(day.costCents)}</td>
                  <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${day.profitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]'}`}>
                    {day.itemsWithCostCount > 0 ? formatCents(day.profitCents) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
