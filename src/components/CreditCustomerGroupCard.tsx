import { CheckCircle2, Phone } from 'lucide-react';
import type { CreditFilter, PendingSettlement } from '@/src/hooks/useCreditSalesReport';
import type { CreditCustomerGroup } from '@/src/utils/creditReportMath';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr, formatTimeFromIso } from '@/src/utils/date';
import { formatItemsSummary, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

interface CreditCustomerGroupCardProps {
  group: CreditCustomerGroup;
  filter: CreditFilter;
  onRequestSettle: (settlement: PendingSettlement) => void;
}

/** Cartão de vendas a prazo agrupadas de um cliente, com botão de baixa individual ou em lote. */
export function CreditCustomerGroupCard({ group, filter, onRequestSettle }: CreditCustomerGroupCardProps) {
  const visibleOrders =
    filter === 'abertas'
      ? group.openOrders
      : filter === 'pagas'
        ? group.paidOrders
        : [...group.openOrders, ...group.paidOrders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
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
              onClick={() => onRequestSettle({
                label: `todas as ${group.openOrders.length} vendas de ${group.customerName}`,
                orderIds: group.openOrders.map((o) => o.id),
                totalCents: group.openTotalCents,
              })}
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
                <span className="text-xs text-[#5C534E]">{formatDateBr(order.operationDate)} · {formatTimeFromIso(order.createdAt)}</span>
                {order.creditPaid ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    Pago{order.creditSettledMethod ? ` (${PAYMENT_METHOD_LABELS[order.creditSettledMethod]})` : ''}
                  </span>
                ) : (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Em aberto</span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-[#5C534E]">{formatItemsSummary(order.items)}</p>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <span className="font-mono text-sm font-bold text-[#1E1916] tabular-nums">{formatCents(order.totalCents)}</span>
              {!order.creditPaid && (
                <button
                  type="button"
                  onClick={() => onRequestSettle({
                    label: `pedido #${order.orderNumber} (${group.customerName})`,
                    orderIds: [order.id],
                    totalCents: order.totalCents,
                  })}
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
}
