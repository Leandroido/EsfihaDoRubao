import { useState } from 'react';
import { Printer } from 'lucide-react';
import { OrderCard } from '@/src/components/OrderCard';
import { useOrdersQueue, type OrderStatusFilter } from '@/src/hooks/useOrdersQueue';
import type { DailyFeesReport, Order } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { formatCents } from '@/src/utils/currency';
import { ORDER_STATUS_LABELS } from '@/src/utils/orderFormat';

interface OrdersQueuePageProps {
  ownerId: string;
  isAdmin?: boolean;
  storeSettings: StoreSettings | null;
  onPrintOrder: (order: Order) => void;
  onOpenFeesReport?: (report: DailyFeesReport) => void;
  onEditOrder?: (order: Order) => void;
}

const FILTERS: OrderStatusFilter[] = ['todos', 'em_preparo', 'saiu_para_entrega', 'concluido', 'cancelado'];

/** Fila operacional de pedidos do dia com filtro por status, edição/reabertura, reimpressão, taxas do dia, Pix e exclusão para admin. */
export function OrdersQueuePage({ ownerId, isAdmin = false, storeSettings, onPrintOrder, onOpenFeesReport, onEditOrder }: OrdersQueuePageProps) {
  const queue = useOrdersQueue(ownerId);
  const [pendingDeleteOrder, setPendingDeleteOrder] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleEditOrder = async (order: Order) => {
    if (!onEditOrder) return;
    if (order.status !== 'em_preparo') {
      const reopened = await queue.changeStatus(order.id, 'em_preparo');
      if (!reopened) return;
      onEditOrder({ ...order, status: 'em_preparo' });
      return;
    }
    onEditOrder(order);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteOrder) return;
    setDeleting(true);
    await queue.removeOrder(pendingDeleteOrder.id);
    setDeleting(false);
    setPendingDeleteOrder(null);
  };

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 px-3 py-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">Fila do Dia</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E]">
            <span>Itens:</span>
            <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(queue.dailyItemsTotalCents)}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenFeesReport?.({
                date: queue.selectedDate,
                orders: queue.dailyDeliveryOrders,
                totalFeesCents: queue.dailyFeesTotalCents,
              })
            }
            title="Visualizar e imprimir taxas do dia"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]"
          >
            <Printer className="h-3.5 w-3.5 shrink-0 text-[#B73116]" />
            <span>Taxas:</span>
            <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(queue.dailyFeesTotalCents)}</span>
          </button>
          <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E]">
            <span>Total:</span>
            <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(queue.dailyTotalCents)}</span>
          </div>
          <input type="date" aria-label="Data da fila" value={queue.selectedDate} onChange={(e) => queue.setSelectedDate(e.target.value)} className="min-h-[40px] max-w-full rounded-xl border border-[#E6E2DC] bg-white px-2.5 text-xs font-semibold text-[#1E1916] focus:border-[#B73116] focus:outline-none sm:px-3 sm:text-sm" />
        </div>
      </div>

      <div className="mt-3 flex max-w-full gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((filter) => {
          const active = queue.statusFilter === filter;
          const label = filter === 'todos' ? 'Todos' : ORDER_STATUS_LABELS[filter];
          const count = filter === 'todos' ? queue.orders.length : queue.orders.filter((o) => o.status === filter).length;
          return (
            <button key={filter} type="button" onClick={() => queue.setStatusFilter(filter)} className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${active ? 'bg-[#1E1916] text-white' : 'border border-[#E6E2DC] bg-white text-[#5C534E] hover:text-[#1E1916]'}`}>
              {label} ({count})
            </button>
          );
        })}
      </div>

      {queue.error && <p role="alert" className="mt-3 rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{queue.error}</p>}

      {queue.loading ? (
        <p className="py-16 text-center text-sm text-[#5C534E]">Carregando pedidos...</p>
      ) : queue.filteredOrders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#1E1916]">Nenhum pedido encontrado</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3.5 sm:gap-4 md:grid-cols-2">
          {queue.filteredOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              storeSettings={storeSettings}
              canDelete={isAdmin}
              canReopen={isAdmin}
              onChangeStatus={(id, status) => void queue.changeStatus(id, status)}
              onPrint={onPrintOrder}
              onEdit={onEditOrder ? (target) => void handleEditOrder(target) : undefined}
              onRequestDelete={setPendingDeleteOrder}
            />
          ))}
        </div>
      )}

      {pendingDeleteOrder && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={`Excluir pedido #${pendingDeleteOrder.orderNumber}`}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-[#1E1916]">Excluir pedido #{pendingDeleteOrder.orderNumber}?</h2>
            <p className="mt-1.5 text-sm text-[#5C534E]">Essa ação remove o pedido permanentemente da fila e do total do dia.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" disabled={deleting} onClick={() => setPendingDeleteOrder(null)} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4] disabled:opacity-60">Cancelar</button>
              <button type="button" disabled={deleting} onClick={() => void handleConfirmDelete()} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
                {deleting ? 'Excluindo...' : 'Excluir pedido'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
