import { useMemo, useState } from 'react';
import { DailyExpensesModal } from '@/src/components/DailyExpensesModal';
import { DailyProfitStrip } from '@/src/components/DailyProfitStrip';
import { DeleteOrderConfirmModal } from '@/src/components/DeleteOrderConfirmModal';
import { OrderCard } from '@/src/components/OrderCard';
import { OrdersQueueHeaderStats } from '@/src/components/OrdersQueueHeaderStats';
import { SelectMotoboyModal } from '@/src/components/SelectMotoboyModal';
import { useDailyExpenses } from '@/src/hooks/useDailyExpenses';
import { useDailyMotoboys } from '@/src/hooks/useDailyMotoboys';
import { useExpenseTypes } from '@/src/hooks/useExpenseTypes';
import { useOrderMotoboyDispatch } from '@/src/hooks/useOrderMotoboyDispatch';
import { useOrdersQueue, type OrderStatusFilter } from '@/src/hooks/useOrdersQueue';
import type { Product } from '@/src/types/catalog';
import type { DailyFeesReport, Order } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { calculateDailyProfitSummary } from '@/src/utils/expenseMath';
import { ORDER_STATUS_LABELS } from '@/src/utils/orderFormat';

interface OrdersQueuePageProps {
  ownerId: string;
  isAdmin?: boolean;
  products?: Product[];
  storeSettings: StoreSettings | null;
  onPrintOrder: (order: Order) => void;
  onOpenFeesReport?: (report: DailyFeesReport) => void;
  onEditOrder?: (order: Order) => void;
}

const FILTERS: OrderStatusFilter[] = ['todos', 'em_preparo', 'saiu_para_entrega', 'concluido', 'cancelado'];

/** Fila operacional de pedidos do dia com filtros, edição, reimpressão, taxas, gastos (admin) e lucro líquido. */
export function OrdersQueuePage({
  ownerId, isAdmin = false, products = [], storeSettings, onPrintOrder, onOpenFeesReport, onEditOrder,
}: OrdersQueuePageProps) {
  const queue = useOrdersQueue(ownerId);
  const expenseTypes = useExpenseTypes(ownerId, isAdmin);
  const dailyExpenses = useDailyExpenses(ownerId, queue.selectedDate, isAdmin);
  const dailyMotoboys = useDailyMotoboys(ownerId, queue.selectedDate);
  const [expensesModalOpen, setExpensesModalOpen] = useState(false);
  const [pendingDeleteOrder, setPendingDeleteOrder] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const profitSummary = useMemo(
    () => calculateDailyProfitSummary(queue.orders, products, dailyExpenses.expenses, queue.selectedDate),
    [queue.orders, products, dailyExpenses.expenses, queue.selectedDate],
  );
  const dispatch = useOrderMotoboyDispatch({
    orders: queue.orders, motoboys: dailyMotoboys.motoboys, isAdmin,
    changeStatus: queue.changeStatus, assignMotoboy: queue.assignMotoboy,
    incrementMotoboyFee: dailyMotoboys.incrementMotoboyFee, adjustMotoboyFee: dailyMotoboys.adjustMotoboyFee,
  });

  const handleEditOrder = async (order: Order) => {
    if (!onEditOrder) return;
    if (order.status === 'em_preparo') { onEditOrder(order); return; }
    const reopened = await queue.changeStatus(order.id, 'em_preparo');
    if (reopened) onEditOrder({ ...order, status: 'em_preparo' });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteOrder) return;
    const target = pendingDeleteOrder;
    setDeleting(true);
    const removed = await queue.removeOrder(target.id);
    if (removed) await dispatch.deductMotoboyOnDelete(target);
    setDeleting(false);
    setPendingDeleteOrder(null);
  };

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 px-3 py-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">Fila de Pedidos</h1>
          {isAdmin && (
            <button type="button" onClick={() => setExpensesModalOpen(true)} className="inline-flex min-h-[38px] items-center rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700">
              Abrir o Serviço
            </button>
          )}
        </div>
        <OrdersQueueHeaderStats
          selectedDate={queue.selectedDate} salesWithoutFeesCents={queue.dailySalesWithoutFeesCents}
          feesTotalCents={queue.dailyFeesTotalCents} dailyTotalCents={queue.dailyTotalCents}
          completedOrdersCount={queue.completedOrdersCount} completedTotalCents={queue.completedTotalCents}
          totalOrdersCount={queue.totalOrdersCount} onDateChange={queue.setSelectedDate}
          onOpenFeesReport={() => onOpenFeesReport?.({ date: queue.selectedDate, orders: queue.dailyDeliveryOrders, totalFeesCents: queue.dailyFeesTotalCents })}
        />
      </div>

      {isAdmin && (
        <DailyProfitStrip profitSummary={profitSummary} onOpenExpenses={() => setExpensesModalOpen(true)} />
      )}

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
      {dispatch.notice && <p role={dispatch.noticeTone === 'warning' ? 'alert' : 'status'} className={`mt-3 rounded-xl border px-4 py-2.5 text-sm font-medium ${dispatch.noticeTone === 'warning' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>{dispatch.notice}</p>}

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
              key={order.id} order={order} storeSettings={storeSettings} canDelete={isAdmin} canReopen={isAdmin}
              hasMotoboys={dailyMotoboys.motoboys.length > 0} canEditMotoboy={isAdmin || (order.motoboyFeeAppliedCents ?? 0) === 0}
              onSelectMotoboy={dispatch.requestSelectMotoboy} onChangeStatus={dispatch.handleChangeStatus} onPrint={onPrintOrder}
              onEdit={onEditOrder ? (target) => void handleEditOrder(target) : undefined} onRequestDelete={setPendingDeleteOrder}
            />
          ))}
        </div>
      )}

      {isAdmin && (
        <DailyExpensesModal
          open={expensesModalOpen} dateIso={queue.selectedDate} expenseTypes={expenseTypes.expenseTypes}
          expenses={dailyExpenses.expenses} loading={dailyExpenses.loading} error={dailyExpenses.error ?? expenseTypes.error}
          profitSummary={profitSummary} onAdd={dailyExpenses.addExpense} onEdit={dailyExpenses.editExpense}
          onRemove={(id) => void dailyExpenses.removeExpense(id)} onCopyPrevious={() => dailyExpenses.copyFromPreviousDay(expenseTypes.expenseTypes)}
          onClose={() => setExpensesModalOpen(false)}
        />
      )}
      <SelectMotoboyModal
        order={dispatch.pendingPick?.order ?? null} options={dispatch.pendingPick?.options ?? []}
        mode={dispatch.pendingPick?.mode ?? 'dispatch'} onConfirm={dispatch.confirmMotoboy} onCancel={dispatch.cancelMotoboy}
      />
      <DeleteOrderConfirmModal
        order={pendingDeleteOrder} deleting={deleting} onCancel={() => setPendingDeleteOrder(null)} onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
