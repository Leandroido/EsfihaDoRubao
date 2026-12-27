import { useMemo, useState } from 'react';
import { CheckCircle2, Phone, Search, X } from 'lucide-react';
import type { Order, SettledPaymentMethod } from '@/src/types/order';
import { groupCreditOrdersByCustomer } from '@/src/utils/creditReportMath';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr, formatTimeFromIso } from '@/src/utils/date';
import { formatItemsSummary, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

interface CreditSalesReportSectionProps {
  orders: Order[];
  loading: boolean;
  error: string | null;
  truncated: boolean;
  onSettleOrders: (orderIds: string[], method: SettledPaymentMethod) => Promise<string | null>;
}

type CreditFilter = 'abertas' | 'pagas' | 'todas';

const SETTLE_METHODS: SettledPaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito'];

interface PendingSettlement {
  label: string;
  orderIds: string[];
  totalCents: number;
}

/** Relatório de vendas "A prazo" agrupadas por cliente com filtro e baixa de pagamento. */
export function CreditSalesReportSection({
  orders,
  loading,
  error,
  truncated,
  onSettleOrders,
}: CreditSalesReportSectionProps) {
  const [filter, setFilter] = useState<CreditFilter>('abertas');
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState<PendingSettlement | null>(null);
  const [settleMethod, setSettleMethod] = useState<SettledPaymentMethod>('pix');
  const [settling, setSettling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const summary = useMemo(() => groupCreditOrdersByCustomer(orders), [orders]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = search.replace(/\D/g, '');
    return summary.customers.filter((group) => {
      if (filter === 'abertas' && group.openOrders.length === 0) return false;
      if (filter === 'pagas' && group.paidOrders.length === 0) return false;
      if (!q) return true;
      const matchesName = group.customerName.toLowerCase().includes(q);
      const matchesPhone = digits.length > 0 && group.customerPhone.replace(/\D/g, '').includes(digits);
      return matchesName || matchesPhone;
    });
  }, [summary.customers, filter, search]);

  const handleConfirmSettle = async () => {
    if (!pending) return;
    setSettling(true);
    setActionError(null);
    const err = await onSettleOrders(pending.orderIds, settleMethod);
    setSettling(false);
    if (err) {
      setActionError(err);
      return;
    }
    setPending(null);
  };

  if (loading) {
    return <p className="py-16 text-center text-sm text-[#5C534E]">Carregando vendas a prazo...</p>;
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{error}</p>}
      {actionError && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{actionError}</p>}
      {truncated && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          Foram carregadas até 1.000 vendas a prazo.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-xs font-semibold text-amber-900">Total em aberto</p>
          <p className="mt-1 font-mono text-xl font-bold text-amber-950 tabular-nums">{formatCents(summary.totalOpenCents)}</p>
          <p className="mt-1 text-[11px] text-amber-800">{summary.openOrdersCount} venda(s) pendente(s)</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold text-emerald-900">Total recebido</p>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-950 tabular-nums">{formatCents(summary.totalPaidCents)}</p>
          <p className="mt-1 text-[11px] text-emerald-800">{summary.paidOrdersCount} venda(s) baixada(s)</p>
        </div>

        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Clientes em aberto</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{summary.openCustomersCount}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{summary.customers.length} cliente(s) no histórico</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E6E2DC] bg-white p-3">
        <div className="flex gap-1 rounded-xl bg-[#EAE8E1] p-1">
          {([
            { id: 'abertas', label: 'Em aberto' },
            { id: 'pagas', label: 'Pagas' },
            { id: 'todas', label: 'Todas' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                filter === tab.id ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E] hover:text-[#1E1916]'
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente ou telefone..."
            aria-label="Buscar cliente a prazo"
            className="min-h-[38px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pl-9 pr-3 text-xs text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {filteredCustomers.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#1E1916]">Nenhuma venda a prazo encontrada</p>
          <p className="mt-1 text-xs text-[#5C534E]">
            {filter === 'abertas' ? 'Não há clientes com saldo pendente no momento.' : 'Altere o filtro ou a busca para ver outros registros.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCustomers.map((group) => {
            const visibleOrders =
              filter === 'abertas'
                ? group.openOrders
                : filter === 'pagas'
                  ? group.paidOrders
                  : [...group.openOrders, ...group.paidOrders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

            return (
              <article key={group.key} className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEE8] bg-[#FAF9F6] px-4 py-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-[#1E1916]">{group.customerName}</h2>
                    {group.customerPhone && (
                      <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-[#5C534E] tabular-nums">
                        <Phone className="h-3 w-3" />
                        {group.customerPhone}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {group.openTotalCents > 0 && (
                      <div className="text-right">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">Em aberto</p>
                        <p className="font-mono text-sm font-bold text-amber-900 tabular-nums">{formatCents(group.openTotalCents)}</p>
                      </div>
                    )}
                    {group.openOrders.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPending({
                            label: `todas as ${group.openOrders.length} vendas de ${group.customerName}`,
                            orderIds: group.openOrders.map((o) => o.id),
                            totalCents: group.openTotalCents,
                          })
                        }
                        className="min-h-[36px] rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                      >
                        Baixar todas
                      </button>
                    )}
                  </div>
                </div>

                <ul className="divide-y divide-[#F0EEE8]">
                  {visibleOrders.map((order) => (
                    <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1E1916]">#{order.orderNumber}</span>
                          <span className="text-xs text-[#5C534E]">
                            {formatDateBr(order.operationDate)} · {formatTimeFromIso(order.createdAt)}
                          </span>
                          {order.creditPaid ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Pago{order.creditSettledMethod ? ` (${PAYMENT_METHOD_LABELS[order.creditSettledMethod]})` : ''}
                            </span>
                          ) : (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              Em aberto
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#5C534E]">{formatItemsSummary(order.items)}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-[#1E1916] tabular-nums">{formatCents(order.totalCents)}</span>
                        {!order.creditPaid && (
                          <button
                            type="button"
                            onClick={() =>
                              setPending({
                                label: `pedido #${order.orderNumber} (${group.customerName})`,
                                orderIds: [order.id],
                                totalCents: order.totalCents,
                              })
                            }
                            className="min-h-[36px] rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                          >
                            Dar baixa
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      {pending && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar baixa de venda a prazo"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-bold text-[#1E1916]">Dar baixa</h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setPending(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-sm text-[#5C534E]">
              Confirmar recebimento de <strong className="font-mono text-[#1E1916]">{formatCents(pending.totalCents)}</strong> referente a {pending.label}?
            </p>
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-[#5C534E]">Forma de pagamento recebida</p>
              <div className="grid grid-cols-2 gap-2">
                {SETTLE_METHODS.map((method) => {
                  const active = settleMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSettleMethod(method)}
                      className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                        active ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      {PAYMENT_METHOD_LABELS[method]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                disabled={settling}
                onClick={() => setPending(null)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4] disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={settling}
                onClick={() => void handleConfirmSettle()}
                className="min-h-[44px] flex-1 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {settling ? 'Salvando...' : 'Confirmar baixa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
