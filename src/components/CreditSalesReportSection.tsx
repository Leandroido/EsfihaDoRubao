import { Search } from 'lucide-react';
import { useCreditSalesReport } from '@/src/hooks/useCreditSalesReport';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { Order, SettledPaymentMethod } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { CreditCustomerGroupCard } from './CreditCustomerGroupCard';
import { CreditSettleModal } from './CreditSettleModal';
import { ListPaginationFooter } from './ListPaginationFooter';

interface CreditSalesReportSectionProps {
  orders: Order[];
  loading: boolean;
  error: string | null;
  truncated: boolean;
  onSettleOrders: (orderIds: string[], method: SettledPaymentMethod) => Promise<string | null>;
}

const FILTER_TABS = [
  { id: 'abertas', label: 'Em aberto' },
  { id: 'pagas', label: 'Pagas' },
  { id: 'todas', label: 'Todas' },
] as const;

/** Relatório de vendas "A prazo" agrupadas por cliente com filtro e baixa de pagamento. */
export function CreditSalesReportSection({ orders, loading, error, truncated, onSettleOrders }: CreditSalesReportSectionProps) {
  const report = useCreditSalesReport(orders, onSettleOrders);
  const pagination = useListPagination(report.filteredCustomers, `${report.filter}:${report.search}`);

  if (loading) {
    return <p className="py-16 text-center text-sm text-[#5C534E]">Carregando vendas a prazo...</p>;
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{error}</p>}
      {report.actionError && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{report.actionError}</p>}
      {truncated && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          Foram carregadas até 1.000 vendas a prazo.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-xs font-semibold text-amber-900">Total em aberto</p>
          <p className="mt-1 font-mono text-xl font-bold text-amber-950 tabular-nums">{formatCents(report.summary.totalOpenCents)}</p>
          <p className="mt-1 text-[11px] text-amber-800">{report.summary.openOrdersCount} venda(s) pendente(s)</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold text-emerald-900">Total recebido</p>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-950 tabular-nums">{formatCents(report.summary.totalPaidCents)}</p>
          <p className="mt-1 text-[11px] text-emerald-800">{report.summary.paidOrdersCount} venda(s) baixada(s)</p>
        </div>

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Clientes em aberto</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{report.summary.openCustomersCount}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{report.summary.customers.length} cliente(s) no histórico</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E6E2DC] bg-white p-3">
        <div className="flex gap-1 rounded-xl bg-[#EAE8E1] p-1">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => report.setFilter(tab.id)}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                report.filter === tab.id ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E] hover:text-[#1E1916]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="search"
            value={report.search}
            onChange={(e) => report.setSearch(e.target.value)}
            placeholder="Buscar cliente ou telefone..."
            aria-label="Buscar cliente a prazo"
            className="min-h-[38px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pl-9 pr-3 text-xs text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {report.filteredCustomers.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#1E1916]">Nenhuma venda a prazo encontrada</p>
          <p className="mt-1 text-xs text-[#5C534E]">
            {report.filter === 'abertas' ? 'Não há clientes com saldo pendente no momento.' : 'Altere o filtro ou a busca para ver outros registros.'}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {pagination.visibleItems.map((group) => (
              <CreditCustomerGroupCard key={group.key} group={group} filter={report.filter} onRequestSettle={report.setPending} />
            ))}
          </div>
          <ListPaginationFooter
            shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
            pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
          />
        </>
      )}

      <CreditSettleModal
        pending={report.pending}
        settleMethod={report.settleMethod}
        settling={report.settling}
        onSelectMethod={report.setSettleMethod}
        onClose={() => report.setPending(null)}
        onConfirm={() => void report.handleConfirmSettle()}
      />
    </div>
  );
}
