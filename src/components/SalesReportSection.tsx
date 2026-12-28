import type { PaymentMethod } from '@/src/types/order';
import type { SalesDaySummary, SalesPeriodReport } from '@/src/types/report';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';
import { PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

interface SalesReportSectionProps {
  report: SalesPeriodReport;
  totalExpensesCents?: number;
  expensesByDate?: Record<string, number>;
}

const PAYMENT_KEYS: PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo', '99', 'ifood'];

function mergeDailyRows(rows: readonly SalesDaySummary[], expensesByDate?: Record<string, number>): SalesDaySummary[] {
  if (!expensesByDate) return [...rows];
  const byDate = new Map(rows.map((day) => [day.dateIso, day]));
  for (const dateIso of Object.keys(expensesByDate)) {
    if (!byDate.has(dateIso)) {
      byDate.set(dateIso, {
        dateIso, ordersCount: 0, revenueCents: 0, itemsRevenueCents: 0,
        deliveryFeeCents: 0, costCents: 0, profitCents: 0, itemsCount: 0, itemsWithCostCount: 0,
      });
    }
  }
  return [...byDate.values()].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

/** Exibe indicadores consolidados de vendas, custos, gastos (admin), lucro bruto/líquido e detalhamento diário. */
export function SalesReportSection({ report, totalExpensesCents, expensesByDate }: SalesReportSectionProps) {
  const showExpenses = totalExpensesCents !== undefined;
  const hasCostData = report.itemsWithCostQty > 0;
  const netProfitCents = report.totalProfitCents - (totalExpensesCents ?? 0);
  const dailyRows = mergeDailyRows(report.dailyRows, expensesByDate);

  if (report.ordersCount === 0 && dailyRows.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhuma venda encontrada no período</p>
        <p className="mt-1 text-xs text-[#5C534E]">Ajuste a data inicial e final e clique em Gerar relatório.</p>
      </div>
    );
  }

  const grossTone = hasCostData ? (report.totalProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';
  const netTone = hasCostData ? (netProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';

  return (
    <div className="space-y-4">
      <div className={`grid gap-3 sm:grid-cols-2 ${showExpenses ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Vendas no período</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.totalRevenueCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Itens {formatCents(report.itemsRevenueCents)} · Entregas {formatCents(report.deliveryFeeCents)}{report.totalDiscountCents > 0 ? ` · Desc. -${formatCents(report.totalDiscountCents)}` : ''}</p>
        </div>

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Custo (ingredientes)</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.totalCostCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{report.itemsWithCostQty} de {report.totalItemsQty} un. com ingredientes</p>
        </div>

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">{showExpenses ? 'Lucro bruto' : 'Lucro estimado'}</p>
          <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${grossTone}`}>{hasCostData ? formatCents(report.totalProfitCents) : '—'}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Sobre itens com ingredientes (sem taxa entrega)</p>
        </div>

        {showExpenses && (
          <>
            <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
              <p className="text-xs font-semibold text-[#5C534E]">Gastos do período</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(totalExpensesCents)}</p>
              <p className="mt-1 text-[11px] text-[#5C534E]">Motoboys, atendentes, ajudantes e outros</p>
            </div>
            <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
              <p className="text-xs font-semibold text-[#5C534E]">Lucro líquido</p>
              <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${netTone}`}>{hasCostData ? formatCents(netProfitCents) : '—'}</p>
              <p className="mt-1 text-[11px] text-[#5C534E]">{hasCostData ? 'Lucro bruto menos gastos do período' : 'Aguardando custos dos ingredientes'}</p>
            </div>
          </>
        )}

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Pedidos e ticket médio</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.averageTicketCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{report.ordersCount} pedido(s) · {report.deliveryCount} delivery · {report.pickupCount} retirada</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
        <h2 className="text-xs font-bold tracking-wide text-[#5C534E] uppercase">Por forma de pagamento</h2>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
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
                <th className="px-3 py-2.5 text-right">{expensesByDate ? 'Lucro bruto' : 'Lucro est.'}</th>
                {expensesByDate && <th className="px-3 py-2.5 text-right">Gastos</th>}
                {expensesByDate && <th className="px-4 py-2.5 text-right">Lucro líq.</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {dailyRows.map((day) => {
                const dayExpense = expensesByDate?.[day.dateIso] ?? 0;
                const dayNet = day.profitCents - dayExpense;
                const dayHasCost = day.itemsWithCostCount > 0;
                return (
                  <tr key={day.dateIso}>
                    <td className="px-4 py-2.5 font-medium text-[#1E1916]">{formatDateBr(day.dateIso)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{day.ordersCount}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(day.revenueCents)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(day.costCents)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${dayHasCost ? (day.profitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]'}`}>
                      {dayHasCost ? formatCents(day.profitCents) : '—'}
                    </td>
                    {expensesByDate && <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(dayExpense)}</td>}
                    {expensesByDate && (
                      <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${dayHasCost ? (dayNet >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]'}`}>
                        {dayHasCost ? formatCents(dayNet) : '—'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
