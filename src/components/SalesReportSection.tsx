import type { PaymentMethod } from '@/src/types/order';
import type { SalesDaySummary, SalesPeriodReport } from '@/src/types/report';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';
import { PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';
import { SalesReportPackagingCard } from './SalesReportPackagingCard';

interface SalesReportSectionProps {
  report: SalesPeriodReport;
  totalStaffCostCents?: number;
  staffCostByDate?: Record<string, number>;
}

const PAYMENT_KEYS: PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo', '99', 'ifood'];

function mergeDailyRows(rows: readonly SalesDaySummary[], staffCostByDate?: Record<string, number>): SalesDaySummary[] {
  if (!staffCostByDate) return [...rows];
  const byDate = new Map(rows.map((day) => [day.dateIso, day]));
  for (const dateIso of Object.keys(staffCostByDate)) {
    if (!byDate.has(dateIso)) {
      byDate.set(dateIso, {
        dateIso, ordersCount: 0, revenueCents: 0, itemsRevenueCents: 0,
        deliveryFeeCents: 0, costCents: 0, packagingCostCents: 0, profitCents: 0, itemsCount: 0, itemsWithCostCount: 0,
      });
    }
  }
  return [...byDate.values()].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

function KpiCard({ label, value, hint, tone = 'text-[#1E1916]' }: { label: string; value: string; hint: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
      <p className="text-xs font-semibold text-[#5C534E]">{label}</p>
      <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${tone}`}>{value}</p>
      <p className="mt-1 text-[11px] text-[#5C534E]">{hint}</p>
    </div>
  );
}

/** Exibe indicadores consolidados de vendas, custos, tempos médios, custo com equipe (admin), lucro e detalhamento diário. */
export function SalesReportSection({ report, totalStaffCostCents, staffCostByDate }: SalesReportSectionProps) {
  const showStaffCost = totalStaffCostCents !== undefined;
  const hasCostData = report.itemsWithCostQty > 0 || report.totalPackagingCostCents > 0;
  const netProfitCents = report.totalProfitCents - (totalStaffCostCents ?? 0);
  const dailyRows = mergeDailyRows(report.dailyRows, staffCostByDate);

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
  const prepHint = report.prepSamplesCount > 0 ? `${report.prepSamplesCount} pedido(s) com registro` : 'Sem registros no período';
  const delHint = report.deliverySamplesCount > 0 ? `${report.deliverySamplesCount} entrega(s) com registro` : 'Sem registros no período';

  return (
    <div className="space-y-4">
      <div className={`grid gap-3 sm:grid-cols-2 ${showStaffCost ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        <KpiCard
          label="Vendas no período"
          value={formatCents(report.totalRevenueCents)}
          hint={`Itens ${formatCents(report.itemsRevenueCents)} · Entregas ${formatCents(report.deliveryFeeCents)}${report.totalDiscountCents > 0 ? ` · Desc. -${formatCents(report.totalDiscountCents)}` : ''}`}
        />
        <KpiCard label="Custo Ingredientes" value={formatCents(report.totalCostCents)} hint={`${report.itemsWithCostQty} de ${report.totalItemsQty} un. com ingredientes`} />
        <KpiCard label="Custo Embalagens" value={formatCents(report.totalPackagingCostCents)} hint={`CMV total: ${formatCents(report.totalCmvCents)}`} />
        <KpiCard label={showStaffCost ? 'Lucro bruto' : 'Lucro estimado'} value={hasCostData ? formatCents(report.totalProfitCents) : '—'} hint="Receita menos ingredientes e embalagens" tone={grossTone} />
        {showStaffCost && (
          <>
            <KpiCard label="Custo com Equipe" value={formatCents(totalStaffCostCents)} hint="Esfiheiros, ajudantes, atendentes, motoboys e gerentes" />
            <KpiCard label="Lucro líquido" value={hasCostData ? formatCents(netProfitCents) : '—'} hint={hasCostData ? 'Lucro bruto menos custo com equipe' : 'Aguardando custos dos ingredientes'} tone={netTone} />
          </>
        )}
        <KpiCard label="Pedidos e ticket médio" value={formatCents(report.averageTicketCents)} hint={`${report.ordersCount} pedido(s) · ${report.deliveryCount} delivery · ${report.pickupCount} retirada`} />
      </div>

      <SalesReportPackagingCard usage={report.packagingUsage} totalPackagingCostCents={report.totalPackagingCostCents} />

      <div className="grid gap-3 sm:grid-cols-2">
        <KpiCard label="Tempo médio de preparo" value={report.averagePrepMinutes !== null ? `${report.averagePrepMinutes} min` : '—'} hint={prepHint} tone={report.averagePrepMinutes !== null ? 'text-[#1E1916]' : 'text-[#78716C]'} />
        <KpiCard label="Tempo médio de entrega" value={report.averageDeliveryMinutes !== null ? `${report.averageDeliveryMinutes} min` : '—'} hint={delHint} tone={report.averageDeliveryMinutes !== null ? 'text-[#1E1916]' : 'text-[#78716C]'} />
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
                <th className="px-3 py-2.5 text-right">Custo emb.</th>
                <th className="px-3 py-2.5 text-right">{staffCostByDate ? 'Lucro bruto' : 'Lucro est.'}</th>
                {staffCostByDate && <th className="px-3 py-2.5 text-right">Custo com Equipe</th>}
                {staffCostByDate && <th className="px-4 py-2.5 text-right">Lucro líquido</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {dailyRows.map((day) => {
                const dayStaffCost = staffCostByDate?.[day.dateIso] ?? 0;
                const dayNet = day.profitCents - dayStaffCost;
                const dayHasCost = day.itemsWithCostCount > 0 || day.packagingCostCents > 0;
                return (
                  <tr key={day.dateIso}>
                    <td className="px-4 py-2.5 font-medium text-[#1E1916]">{formatDateBr(day.dateIso)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{day.ordersCount}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(day.revenueCents)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(day.costCents)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(day.packagingCostCents)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${dayHasCost ? (day.profitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]'}`}>{dayHasCost ? formatCents(day.profitCents) : '—'}</td>
                    {staffCostByDate && <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatCents(dayStaffCost)}</td>}
                    {staffCostByDate && <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${dayHasCost ? (dayNet >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]'}`}>{dayHasCost ? formatCents(dayNet) : '—'}</td>}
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
