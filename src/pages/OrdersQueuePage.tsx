import { useMemo, useState } from 'react';
import { Calendar, Play } from 'lucide-react';
import { CourierRoutesBar } from '@/src/components/CourierRoutesBar';
import { DailyProfitStrip } from '@/src/components/DailyProfitStrip';
import { OrderCard } from '@/src/components/OrderCard';
import { OrdersQueueHeaderStats } from '@/src/components/OrdersQueueHeaderStats';
import { OrdersQueueModals } from '@/src/components/OrdersQueueModals';
import { OrdersQueueNotices } from '@/src/components/OrdersQueueNotices';
import { useDailyEsfiheiros } from '@/src/hooks/useDailyEsfiheiros';
import { useDailyMotoboys } from '@/src/hooks/useDailyMotoboys';
import { useDailyStaff } from '@/src/hooks/useDailyStaff';
import { useOrderMotoboyDispatch } from '@/src/hooks/useOrderMotoboyDispatch';
import { useOrdersQueue, type OrderStatusFilter } from '@/src/hooks/useOrdersQueue';
import { useShiftActions } from '@/src/hooks/useShiftActions';
import { useStaffMembers } from '@/src/hooks/useStaffMembers';
import type { DeliveryZone, Product } from '@/src/types/catalog';
import type { DailyFeesReport, Order } from '@/src/types/order';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { formatDateBr } from '@/src/utils/date';
import { ORDER_STATUS_LABELS } from '@/src/utils/orderFormat';
import { calculateQueuePrepMinutes, countActiveEsfiheiros, resolvePrepStaffCount } from '@/src/utils/prepTimeMath';
import { calculateDailyProfitSummary } from '@/src/utils/staffMath';
import { isValidOperationDateIso } from '@/src/utils/storeSettingsMapper';

interface OrdersQueuePageProps {
  ownerId: string; isAdmin?: boolean; products?: Product[]; zones?: DeliveryZone[]; storeSettings: StoreSettings | null;
  onSaveSettings?: (input: StoreSettingsInput) => Promise<string | null>;
  onOpenShift?: (dateStr: string) => Promise<string | null>;
  onCloseShift?: () => Promise<string | null>;
  onPrintOrder: (order: Order) => void; onOpenFeesReport?: (report: DailyFeesReport) => void; onEditOrder?: (order: Order) => void;
}
const FILTERS: OrderStatusFilter[] = ['todos', 'em_preparo', 'pronto', 'saiu_para_entrega', 'concluido', 'cancelado'];

/** Fila operacional de pedidos do dia conectada ao turno ativo, rotas, equipe e fechamento de taxas. */
export function OrdersQueuePage({
  ownerId, isAdmin = false, products = [], zones = [], storeSettings,
  onOpenShift, onCloseShift, onPrintOrder, onOpenFeesReport, onEditOrder,
}: OrdersQueuePageProps) {
  const activeOperationDate = storeSettings?.shiftStatus === 'open' && isValidOperationDateIso(storeSettings.activeOperationDate)
    ? storeSettings.activeOperationDate.trim() : null;
  const isShiftOpen = Boolean(activeOperationDate), queue = useOrdersQueue(ownerId, activeOperationDate);
  const effectiveDate = activeOperationDate ?? queue.selectedDate;
  const staffMembers = useStaffMembers(ownerId, isAdmin), dailyStaff = useDailyStaff(ownerId, effectiveDate, isAdmin, isAdmin);
  const dailyEsfiheiros = useDailyEsfiheiros(ownerId, effectiveDate, !isAdmin);
  const dailyMotoboys = useDailyMotoboys(ownerId, effectiveDate), shift = useShiftActions({ ownerId, onOpenShift, onCloseShift });
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [pendingDeleteOrder, setPendingDeleteOrder] = useState<Order | null>(null);
  const [pendingReopenCredit, setPendingReopenCredit] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false), [reopening, setReopening] = useState(false);
  const profitSummary = useMemo(() => calculateDailyProfitSummary(queue.orders, products, dailyStaff.entries, effectiveDate), [queue.orders, products, dailyStaff.entries, effectiveDate]);
  const activeEsfiheirosCount = isAdmin ? countActiveEsfiheiros(dailyStaff.entries) : dailyEsfiheiros.activeCount;
  const kitchenSettings = useMemo(() => ({ ...(storeSettings ?? {}), activeEsfiheirosCount }), [storeSettings, activeEsfiheirosCount]);
  const queuePrepMinutes = useMemo(() => calculateQueuePrepMinutes(queue.orders, products, kitchenSettings), [queue.orders, products, kitchenSettings]);
  const dispatch = useOrderMotoboyDispatch({ orders: queue.orders, motoboys: dailyMotoboys.motoboys, isAdmin, changeStatus: queue.changeStatus, assignMotoboy: queue.assignMotoboy });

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
          {isShiftOpen && activeOperationDate && (
            <span className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800">
              <Calendar className="h-3 w-3" aria-hidden="true" />
              Turno: {formatDateBr(activeOperationDate)}
            </span>
          )}
          {isAdmin && !isShiftOpen && (
            <button type="button" onClick={() => shift.setOpenShiftModalOpen(true)} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700">
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Abrir Serviço
            </button>
          )}
          {isAdmin && (
            <DailyProfitStrip profitSummary={profitSummary} onOpenStaff={() => setStaffModalOpen(true)} onCloseShift={isShiftOpen ? shift.requestCloseShift : undefined} />
          )}
        </div>
        <OrdersQueueHeaderStats
          selectedDate={effectiveDate} salesWithoutFeesCents={queue.dailySalesWithoutFeesCents}
          feesTotalCents={queue.dailyFeesTotalCents} totalSoldCents={queue.dailyTotalCents} queuePrepMinutes={queuePrepMinutes}
          prepStaffCount={resolvePrepStaffCount(kitchenSettings)}
          activeMotoboysCount={dailyMotoboys.motoboys.length}
          totalOrdersCount={queue.totalOrdersCount}
          greenCount={queue.urgencyCounts.green} yellowCount={queue.urgencyCounts.yellow}
          redCount={queue.urgencyCounts.red} readyOrdersCount={queue.orders.filter((o) => o.status === 'pronto').length}
          completedOrdersCount={queue.completedOrdersCount} onDateChange={queue.setSelectedDate}
          onOpenFeesReport={() => onOpenFeesReport?.({ date: effectiveDate, orders: queue.dailyDeliveryOrders, totalFeesCents: queue.dailyFeesTotalCents, motoboys: dailyMotoboys.allMotoboys.map(({ staffMemberId, staffName, dailyRateCents }) => ({ staffMemberId, staffName, dailyRateCents })) })}
        />
      </div>
      {!isShiftOpen && !isAdmin && (
        <div role="alert" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
          Serviço fechado. Aguarde o administrador abrir o turno do dia.
        </div>
      )}
      <div className="mt-3 flex max-w-full gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((filter) => {
          const active = queue.statusFilter === filter;
          const count = filter === 'todos' ? queue.orders.length : queue.orders.filter((o) => o.status === filter).length;
          return <button key={filter} type="button" onClick={() => queue.setStatusFilter(filter)} className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${active ? 'bg-[#1E1916] text-white' : 'border border-[#E6E2DC] bg-white text-[#5C534E] hover:text-[#1E1916]'}`}>{filter === 'todos' ? 'Todos' : ORDER_STATUS_LABELS[filter]} ({count})</button>;
        })}
      </div>
      <CourierRoutesBar orders={queue.orders} motoboys={dailyMotoboys.allMotoboys} zones={zones} storeSettings={storeSettings} />
      <OrdersQueueNotices error={queue.error} notice={dispatch.notice} noticeTone={dispatch.noticeTone} showNoMotoboyWarning={!queue.loading && dailyMotoboys.motoboys.length === 0 && queue.dailyDeliveryOrders.length > 0} isAdmin={isAdmin} onOpenStaff={() => setStaffModalOpen(true)} />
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
      <OrdersQueueModals
        ownerId={ownerId} isAdmin={isAdmin} dateIso={effectiveDate} openOrdersCount={queue.openOrdersCount}
        staffModalOpen={staffModalOpen} openShiftModalOpen={shift.openShiftModalOpen} closeShiftOpen={shift.closeShiftOpen}
        closingShift={shift.closingShift} closeShiftError={shift.closeShiftError}
        staffMembers={staffMembers.staffMembers} staffMembersError={staffMembers.error}
        dailyStaffEntries={dailyStaff.entries} dailyStaffLoading={dailyStaff.loading} dailyStaffError={dailyStaff.error}
        profitSummary={profitSummary} pendingPick={dispatch.pendingPick}
        pendingDeleteOrder={pendingDeleteOrder} deleting={deleting} pendingReopenCredit={pendingReopenCredit} reopening={reopening}
        onAddStaff={dailyStaff.addEntry} onEditStaff={dailyStaff.editEntry} onToggleStaffActive={dailyStaff.toggleEntryActive} onRemoveStaff={(id) => void dailyStaff.removeEntry(id)}
        onCopyPreviousStaff={() => dailyStaff.copyFromPreviousDay(staffMembers.staffMembers)}
        onOpenShiftConfirm={shift.handleOpenShift} onCloseShiftConfirm={() => void shift.confirmCloseShift()}
        onCloseStaffModal={() => setStaffModalOpen(false)} onCloseOpenShiftModal={() => shift.setOpenShiftModalOpen(false)} onCloseCloseShiftModal={() => shift.setCloseShiftOpen(false)}
        onConfirmMotoboy={dispatch.confirmMotoboy} onCancelMotoboy={dispatch.cancelMotoboy}
        onCancelDelete={() => setPendingDeleteOrder(null)} onConfirmDelete={async () => { if (!pendingDeleteOrder) return; setDeleting(true); await queue.removeOrder(pendingDeleteOrder.id); setDeleting(false); setPendingDeleteOrder(null); }}
        onCancelReopen={() => setPendingReopenCredit(null)} onConfirmReopen={async () => { if (!pendingReopenCredit) return; setReopening(true); await proceedEditOrder(pendingReopenCredit); setReopening(false); setPendingReopenCredit(null); }}
      />
    </div>
  );
}
