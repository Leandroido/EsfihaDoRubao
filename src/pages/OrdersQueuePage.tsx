import { useMemo, useState } from 'react';
import { CourierRoutesBar } from '@/src/components/CourierRoutesBar';
import { DailyExpensesModal } from '@/src/components/DailyExpensesModal';
import { DailyProfitStrip } from '@/src/components/DailyProfitStrip';
import { DeleteOrderConfirmModal } from '@/src/components/DeleteOrderConfirmModal';
import { OrderCard } from '@/src/components/OrderCard';
import { OrdersQueueHeaderStats } from '@/src/components/OrdersQueueHeaderStats';
import { OrdersQueueNotices } from '@/src/components/OrdersQueueNotices';
import { ReopenCreditConfirmModal } from '@/src/components/ReopenCreditConfirmModal';
import { SelectMotoboyModal } from '@/src/components/SelectMotoboyModal';
import { useDailyExpenses } from '@/src/hooks/useDailyExpenses';
import { useDailyMotoboys } from '@/src/hooks/useDailyMotoboys';
import { useExpenseTypes } from '@/src/hooks/useExpenseTypes';
import { useOrderMotoboyDispatch } from '@/src/hooks/useOrderMotoboyDispatch';
import { useOrdersQueue, type OrderStatusFilter } from '@/src/hooks/useOrdersQueue';
import type { DeliveryZone, Product } from '@/src/types/catalog';
import type { DailyFeesReport, Order } from '@/src/types/order';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { calculateDailyProfitSummary } from '@/src/utils/expenseMath';
import { ORDER_STATUS_LABELS } from '@/src/utils/orderFormat';
import { calculateQueuePrepMinutes } from '@/src/utils/prepTimeMath';

interface OrdersQueuePageProps {
  ownerId: string; isAdmin?: boolean; products?: Product[]; zones?: DeliveryZone[]; storeSettings: StoreSettings | null;
  onSaveSettings?: (input: StoreSettingsInput) => Promise<string | null>;
  onPrintOrder: (order: Order) => void; onOpenFeesReport?: (report: DailyFeesReport) => void; onEditOrder?: (order: Order) => void;
}
const FILTERS: OrderStatusFilter[] = ['todos', 'em_preparo', 'pronto', 'saiu_para_entrega', 'concluido', 'cancelado'];

/** Fila operacional de pedidos do dia com filtros, rotas por motoboy, edição, reimpressão, taxas e gastos (admin). */
export function OrdersQueuePage({ ownerId, isAdmin = false, products = [], zones = [], storeSettings, onSaveSettings, onPrintOrder, onOpenFeesReport, onEditOrder }: OrdersQueuePageProps) {
  const queue = useOrdersQueue(ownerId);
  const expenseTypes = useExpenseTypes(ownerId, isAdmin);
  const dailyExpenses = useDailyExpenses(ownerId, queue.selectedDate, isAdmin);
  const dailyMotoboys = useDailyMotoboys(ownerId, queue.selectedDate);
  const [expensesModalOpen, setExpensesModalOpen] = useState(false);
  const [pendingDeleteOrder, setPendingDeleteOrder] = useState<Order | null>(null);
  const [pendingReopenCredit, setPendingReopenCredit] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reopening, setReopening] = useState(false);

  const profitSummary = useMemo(
    () => calculateDailyProfitSummary(queue.orders, products, dailyExpenses.expenses, queue.selectedDate),
    [queue.orders, products, dailyExpenses.expenses, queue.selectedDate],
  );
  const queuePrepMinutes = useMemo(
    () => calculateQueuePrepMinutes(queue.orders, products, storeSettings),
    [queue.orders, products, storeSettings],
  );
  const dispatch = useOrderMotoboyDispatch({
    orders: queue.orders,
    motoboys: dailyMotoboys.motoboys,
    isAdmin,
    changeStatus: queue.changeStatus,
    assignMotoboy: queue.assignMotoboy,
  });

  const proceedEditOrder = async (order: Order) => {
    if (!onEditOrder) return;
    if (order.status === 'em_preparo') { onEditOrder(order); return; }
    if (await queue.changeStatus(order.id, 'em_preparo')) onEditOrder({ ...order, status: 'em_preparo' });
  };
  const handleEditOrder = (order: Order) => {
    if (order.paymentMethod === 'a_prazo' && order.creditPaid === true) { setPendingReopenCredit(order); return; }
    void proceedEditOrder(order);
  };

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0 px-3 py-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">Fila de Pedidos</h1>
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setExpensesModalOpen(true)} className="inline-flex min-h-[38px] items-center rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700">
                Abrir o Serviço
              </button>
              <DailyProfitStrip profitSummary={profitSummary} onOpenExpenses={() => setExpensesModalOpen(true)} />
            </div>
          )}
        </div>
        <OrdersQueueHeaderStats
          selectedDate={queue.selectedDate} salesWithoutFeesCents={queue.dailySalesWithoutFeesCents}
          feesTotalCents={queue.dailyFeesTotalCents} totalSoldCents={queue.dailyTotalCents} queuePrepMinutes={queuePrepMinutes}
          prepStaffCount={storeSettings?.prepStaffCount} canEditStaff={isAdmin && Boolean(onSaveSettings)}
          totalOrdersCount={queue.totalOrdersCount}
          greenCount={queue.urgencyCounts.green} yellowCount={queue.urgencyCounts.yellow}
          redCount={queue.urgencyCounts.red} readyOrdersCount={queue.orders.filter((o) => o.status === 'pronto').length}
          completedOrdersCount={queue.completedOrdersCount} onDateChange={queue.setSelectedDate}
          onChangePrepStaffCount={(prepStaffCount) => void onSaveSettings?.({ pixKey: storeSettings?.pixKey ?? '', pixMerchantName: storeSettings?.pixMerchantName ?? '', pixMerchantCity: storeSettings?.pixMerchantCity ?? '', prepStaffCount })}
          onOpenFeesReport={() => onOpenFeesReport?.({ date: queue.selectedDate, orders: queue.dailyDeliveryOrders, totalFeesCents: queue.dailyFeesTotalCents, motoboys: dailyMotoboys.motoboys.map(({ expenseTypeId, expenseName, amountCents }) => ({ expenseTypeId, expenseName, amountCents })) })}
        />
      </div>
      <div className="mt-3 flex max-w-full gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((filter) => {
          const active = queue.statusFilter === filter;
          const count = filter === 'todos' ? queue.orders.length : queue.orders.filter((o) => o.status === filter).length;
          return <button key={filter} type="button" onClick={() => queue.setStatusFilter(filter)} className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${active ? 'bg-[#1E1916] text-white' : 'border border-[#E6E2DC] bg-white text-[#5C534E] hover:text-[#1E1916]'}`}>{filter === 'todos' ? 'Todos' : ORDER_STATUS_LABELS[filter]} ({count})</button>;
        })}
      </div>
      <CourierRoutesBar orders={queue.orders} motoboys={dailyMotoboys.motoboys} zones={zones} storeSettings={storeSettings} />
      <OrdersQueueNotices error={queue.error} notice={dispatch.notice} noticeTone={dispatch.noticeTone} showNoMotoboyWarning={!queue.loading && dailyMotoboys.motoboys.length === 0 && queue.dailyDeliveryOrders.length > 0} isAdmin={isAdmin} onOpenExpenses={() => setExpensesModalOpen(true)} />

      {queue.loading ? (
        <p className="py-16 text-center text-sm text-[#5C534E]">Carregando pedidos...</p>
      ) : queue.filteredOrders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center"><p className="text-sm font-semibold text-[#1E1916]">Nenhum pedido encontrado</p></div>
      ) : (
        <div className="mt-4 grid gap-3.5 sm:gap-4 md:grid-cols-2">
          {queue.filteredOrders.map((order) => (
            <OrderCard
              key={order.id} order={order} storeSettings={storeSettings} canDelete={isAdmin} canReopen={isAdmin}
              hasMotoboys={dailyMotoboys.motoboys.length > 0} nowMs={queue.nowMs}
              onSelectMotoboy={dispatch.requestSelectMotoboy} onChangeStatus={dispatch.handleChangeStatus} onPrint={onPrintOrder}
              onEdit={onEditOrder ? handleEditOrder : undefined} onRequestDelete={setPendingDeleteOrder}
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
      <SelectMotoboyModal order={dispatch.pendingPick?.order ?? null} options={dispatch.pendingPick?.options ?? []} mode={dispatch.pendingPick?.mode ?? 'dispatch'} onConfirm={dispatch.confirmMotoboy} onCancel={dispatch.cancelMotoboy} />
      <DeleteOrderConfirmModal
        order={pendingDeleteOrder} deleting={deleting} onCancel={() => setPendingDeleteOrder(null)}
        onConfirm={async () => { if (!pendingDeleteOrder) return; setDeleting(true); await queue.removeOrder(pendingDeleteOrder.id); setDeleting(false); setPendingDeleteOrder(null); }}
      />
      <ReopenCreditConfirmModal
        order={pendingReopenCredit} reopening={reopening} onCancel={() => setPendingReopenCredit(null)}
        onConfirm={async () => { if (!pendingReopenCredit) return; setReopening(true); await proceedEditOrder(pendingReopenCredit); setReopening(false); setPendingReopenCredit(null); }}
      />
    </div>
  );
}
