import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AbcProductsReportSection } from '@/src/components/AbcProductsReportSection';
import { ChannelsPaymentsReportSection } from '@/src/components/ChannelsPaymentsReportSection';
import { CreditSalesReportSection } from '@/src/components/CreditSalesReportSection';
import { CustomerCrmReportSection } from '@/src/components/CustomerCrmReportSection';
import { NeighborhoodReportSection } from '@/src/components/NeighborhoodReportSection';
import { PeakHoursReportSection } from '@/src/components/PeakHoursReportSection';
import { SalesReportSection } from '@/src/components/SalesReportSection';
import { SoldItemsReportSection } from '@/src/components/SoldItemsReportSection';
import { StaffReportSection } from '@/src/components/StaffReportSection';
import { useCustomerCrmReport } from '@/src/hooks/useCustomerCrmReport';
import { useReportStaff } from '@/src/hooks/useReportStaff';
import { useSalesReport } from '@/src/hooks/useSalesReport';
import { fetchCreditOrders } from '@/src/services/orderReportService';
import { settleCreditOrder } from '@/src/services/orderService';
import type { DeliveryZone, Product } from '@/src/types/catalog';
import type { Order, SettledPaymentMethod } from '@/src/types/order';
import { getLocalDateIso, getMonthStartIso, shiftLocalDateIso } from '@/src/utils/date';
import { buildReportSubNav, type ReportTab } from '@/src/utils/navigationConfig';

interface ReportsPageProps { ownerId: string; products: Product[]; zones?: readonly DeliveryZone[]; isAdmin?: boolean; activeSubTab?: ReportTab; onChangeSubTab?: (tab: ReportTab) => void; }

/** Página de relatórios gerenciais: vendas, itens, curva ABC, canais, bairros, picos, CRM, equipe (admin) e a prazo. */
export function ReportsPage({ ownerId, products, zones = [], isAdmin = false, activeSubTab, onChangeSubTab }: ReportsPageProps) {
  const { startDate, setStartDate, endDate, setEndDate, loading, error, truncated, orders, report, appliedRange, generateReport } =
    useSalesReport(ownerId, products);
  const reportStaff = useReportStaff(ownerId, appliedRange.start, appliedRange.end, isAdmin);
  const [localActiveReport, setLocalActiveReport] = useState<ReportTab>('vendas');
  const activeReport = activeSubTab ?? localActiveReport;
  const setActiveReport = (next: ReportTab) => { setLocalActiveReport(next); onChangeSubTab?.(next); };
  const [creditOrders, setCreditOrders] = useState<Order[]>([]);
  const [creditLoading, setCreditLoading] = useState(false);
  const [creditError, setCreditError] = useState<string | null>(null);
  const [creditTruncated, setCreditTruncated] = useState(false);
  const todayIso = getLocalDateIso();
  const crm = useCustomerCrmReport(activeReport === 'crm', todayIso);
  const usesPeriodFilter = activeReport !== 'prazo' && activeReport !== 'crm';

  const loadCreditOrders = useCallback(async () => {
    setCreditLoading(true);
    setCreditError(null);
    try {
      const result = await fetchCreditOrders();
      setCreditOrders(result.orders);
      setCreditTruncated(result.truncated);
    } catch { setCreditError('Não foi possível carregar as vendas a prazo.'); }
    finally { setCreditLoading(false); }
  }, []);

  useEffect(() => {
    if (activeReport === 'prazo') void loadCreditOrders();
  }, [activeReport, loadCreditOrders]);

  const handleSettleCreditOrders = async (orderIds: string[], method: SettledPaymentMethod): Promise<string | null> => {
    try {
      await Promise.all(orderIds.map((id) => settleCreditOrder(id, method)));
      const nowIso = new Date().toISOString();
      const idSet = new Set(orderIds);
      setCreditOrders((prev) => prev.map((o) => (idSet.has(o.id) ? { ...o, creditPaid: true, creditPaidAt: nowIso, creditSettledMethod: method } : o)));
      return null;
    } catch { return 'Não foi possível dar baixa nesta venda. Tente novamente.'; }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void generateReport();
  };

  const tabs = buildReportSubNav(isAdmin);

  const renderPeriodSection = () => {
    if (activeReport === 'vendas') return <SalesReportSection report={report} totalStaffCostCents={reportStaff.totalStaffCostCents} staffCostByDate={reportStaff.staffCostByDate} />;
    if (activeReport === 'itens') return <SoldItemsReportSection report={report} />;
    if (activeReport === 'abc') return <AbcProductsReportSection report={report} />;
    if (activeReport === 'canais') return <ChannelsPaymentsReportSection orders={orders} />;
    if (activeReport === 'bairros') return <NeighborhoodReportSection orders={orders} zones={zones} />;
    if (activeReport === 'picos') return <PeakHoursReportSection orders={orders} />;
    return isAdmin ? <StaffReportSection entries={reportStaff.entries} orders={orders} grossRevenueCents={report.itemsRevenueCents + report.deliveryFeeCents} /> : null;
  };

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-3 py-4 sm:px-6 sm:py-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">Relatórios</h1>
        {usesPeriodFilter && report.canceledCount > 0 && (
          <span className="text-xs font-medium text-[#5C534E]">{report.canceledCount} pedido(s) cancelado(s) ignorado(s)</span>
        )}
      </div>

      {usesPeriodFilter && (
        <form onSubmit={handleSubmit} className="mb-4 rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[140px] flex-1 sm:flex-none">
              <label htmlFor="report-start" className="mb-1 block text-xs font-semibold text-[#5C534E]">Data inicial</label>
              <input id="report-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm font-medium text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none" />
            </div>
            <div className="min-w-[140px] flex-1 sm:flex-none">
              <label htmlFor="report-end" className="mb-1 block text-xs font-semibold text-[#5C534E]">Data final</label>
              <input id="report-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm font-medium text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none" />
            </div>
            <button type="submit" disabled={loading} className="min-h-[42px] rounded-xl bg-[#B73116] px-4 text-xs font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60">
              {loading ? 'Gerando...' : 'Gerar relatório'}
            </button>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => void generateReport(todayIso, todayIso)} className="min-h-[38px] rounded-lg border border-[#E6E2DC] px-2.5 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">Hoje</button>
              <button type="button" onClick={() => void generateReport(shiftLocalDateIso(todayIso, -6), todayIso)} className="min-h-[38px] rounded-lg border border-[#E6E2DC] px-2.5 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">7 dias</button>
              <button type="button" onClick={() => void generateReport(getMonthStartIso(), todayIso)} className="min-h-[38px] rounded-lg border border-[#E6E2DC] px-2.5 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">Este mês</button>
            </div>
          </div>
        </form>
      )}

      <div className="mb-4 flex max-w-full gap-1 overflow-x-auto rounded-xl bg-[#EAE8E1] p-1 md:hidden">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" onClick={() => setActiveReport(tab.id)} className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${activeReport === tab.id ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E] hover:text-[#1E1916]'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeReport === 'prazo' ? (
        <CreditSalesReportSection orders={creditOrders} loading={creditLoading} error={creditError} truncated={creditTruncated} onSettleOrders={handleSettleCreditOrders} />
      ) : activeReport === 'crm' ? (
        <CustomerCrmReportSection report={crm.crmReport} loading={crm.loading} error={crm.error} />
      ) : (
        <>
          {error && <p role="alert" className="mb-4 rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{error}</p>}
          {(activeReport === 'vendas' || activeReport === 'equipe') && isAdmin && reportStaff.error && (
            <p role="alert" className="mb-4 rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{reportStaff.error}</p>
          )}
          {truncated && (
            <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              O período atingiu o limite de 1.000 pedidos por consulta. Reduza o intervalo de datas para resultados completos.
            </p>
          )}
          {loading ? <p className="py-16 text-center text-sm text-[#5C534E]">Gerando relatório...</p> : renderPeriodSection()}
        </>
      )}
    </div>
  );
}
