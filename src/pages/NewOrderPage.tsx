import { useEffect, useRef, useState } from 'react';
import { CatalogPicker } from '@/src/components/CatalogPicker';
import { CloseOrderTabModal } from '@/src/components/CloseOrderTabModal';
import { DraftCartPanel } from '@/src/components/DraftCartPanel';
import { NewOrderTabPrompt } from '@/src/components/NewOrderTabPrompt';
import { OrderCheckoutForm } from '@/src/components/OrderCheckoutForm';
import { OrderTabsBar } from '@/src/components/OrderTabsBar';
import { useOrderTabs } from '@/src/hooks/useOrderTabs';
import type { DeliveryZone, DeliveryZoneInput, Product } from '@/src/types/catalog';
import type { Order, OrderDraftTab, OrderItem } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { loadPendingFeeZoneIds, savePendingFeeZoneIds } from '@/src/utils/zoneLookup';

interface NewOrderPageProps {
  ownerId: string;
  products: Product[];
  zones: DeliveryZone[];
  storeSettings: StoreSettings | null;
  focusSignal?: number;
  editOrderRequest?: { order: Order; seq: number } | null;
  onConsumeEditRequest?: () => void;
  onLookupCustomerByPhone?: (phone: string) => Promise<Order | null>;
  onSaveZone?: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCreateZoneInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
  onOrderCreated: (order: Order, shouldPrint: boolean) => void;
}

/** Tela de lançamento rápido com múltiplas abas de pedidos salvas em localStorage e edição de pedidos reabertos. */
export function NewOrderPage({
  ownerId,
  products,
  zones,
  storeSettings,
  focusSignal = 0,
  editOrderRequest = null,
  onConsumeEditRequest,
  onLookupCustomerByPhone,
  onSaveZone,
  onCreateZoneInline,
  onOrderCreated,
}: NewOrderPageProps) {
  const [printOnSave, setPrintOnSave] = useState(true);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [newTabModalOpen, setNewTabModalOpen] = useState(false);
  const [pendingCloseTab, setPendingCloseTab] = useState<OrderDraftTab | null>(null);
  const [focusQty, setFocusQty] = useState<{ productId: string; seq: number } | null>(null);
  const [clearSearchSignal, setClearSearchSignal] = useState(0);
  const [pendingFeeZoneIds, setPendingFeeZoneIds] = useState<string[]>(() => loadPendingFeeZoneIds());
  const searchInputRef = useRef<HTMLInputElement>(null);
  const deliveryFirstFieldRef = useRef<HTMLInputElement>(null);
  const lastEditSeqRef = useRef<number>(0);
  const orderTabs = useOrderTabs(ownerId, zones);
  const hasActiveTab = orderTabs.activeTab !== null;
  const editingOrder = orderTabs.activeTab?.editingOrder;

  const markZoneFeePending = (zoneId: string) => {
    setPendingFeeZoneIds((prev) => {
      if (prev.includes(zoneId)) return prev;
      const next = [...prev, zoneId];
      savePendingFeeZoneIds(next);
      return next;
    });
  };

  const clearZoneFeePending = (zoneId: string) => {
    setPendingFeeZoneIds((prev) => {
      if (!prev.includes(zoneId)) return prev;
      const next = prev.filter((id) => id !== zoneId);
      savePendingFeeZoneIds(next);
      return next;
    });
  };

  useEffect(() => {
    if (!editOrderRequest || editOrderRequest.seq === lastEditSeqRef.current) return;
    lastEditSeqRef.current = editOrderRequest.seq;
    setSuccessMsg(null);
    orderTabs.openEditTab(editOrderRequest.order);
    onConsumeEditRequest?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editOrderRequest]);

  useEffect(() => {
    if (!hasActiveTab || newTabModalOpen || pendingCloseTab) return;
    const applyFocus = (onlyIfIdle: boolean) => {
      if (onlyIfIdle && document.activeElement && document.activeElement !== document.body) return;
      searchInputRef.current?.focus({ preventScroll: true });
    };
    applyFocus(false);
    const raf = window.requestAnimationFrame(() => applyFocus(true));
    const timer = window.setTimeout(() => applyFocus(true), 60);
    return () => { window.cancelAnimationFrame(raf); window.clearTimeout(timer); };
  }, [focusSignal, hasActiveTab, orderTabs.activeTabId, newTabModalOpen, pendingCloseTab]);

  const handleOpenTab = (customerName: string, customerPhone = '', matchedOrder?: Order | null) => {
    setSuccessMsg(null);
    setNewTabModalOpen(false);
    orderTabs.openTab(customerName, customerPhone, matchedOrder);
  };
  const handleRequestCloseTab = (tab: OrderDraftTab) => (tab.draft.items.length > 0 ? setPendingCloseTab(tab) : orderTabs.closeTab(tab.id));
  const handleConfirmCloseTab = (tabId: string) => { orderTabs.closeTab(tabId); setPendingCloseTab(null); };
  const handleAddAndFocusQty = (product: Product) => {
    orderTabs.addProduct(product);
    setFocusQty((prev) => ({ productId: product.id, seq: (prev?.seq ?? 0) + 1 }));
  };
  const focusSearch = () => { searchInputRef.current?.focus(); searchInputRef.current?.select(); };
  const focusAndClearSearch = () => { setClearSearchSignal((n) => n + 1); searchInputRef.current?.focus(); };
  const focusDelivery = () => {
    deliveryFirstFieldRef.current?.focus();
    deliveryFirstFieldRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  };
  const handleIncrementFromCart = (item: OrderItem) => {
    const product = products.find((p) => p.id === item.productId) ?? {
      id: item.productId, name: item.productName, category: 'outros' as const,
      priceCents: item.unitPriceCents, active: true, ownerId, createdAt: '', updatedAt: '',
    };
    orderTabs.addProduct(product);
  };
  const handleSubmit = async () => {
    setSuccessMsg(null);
    const wasEditing = Boolean(editingOrder);
    const saved = await orderTabs.submitOrder();
    if (!saved) return;
    setSuccessMsg(
      wasEditing
        ? `Pedido #${saved.orderNumber} atualizado com sucesso.`
        : `Pedido #${saved.orderNumber} registrado com sucesso.`,
    );
    onOrderCreated(saved, printOnSave);
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-5">
      <div className="mb-3"><h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">{editingOrder ? `Editando Pedido #${editingOrder.orderNumber}` : 'Novo Pedido'}</h1></div>
      {successMsg && <div role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">{successMsg}</div>}
      {editingOrder && (
        <div role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-900">
          Editando pedido #{editingOrder.orderNumber} — ao salvar, o pedido será atualizado sem duplicar e pronto para reimpressão.
        </div>
      )}
      {orderTabs.tabs.length > 0 && (
        <OrderTabsBar
          tabs={orderTabs.tabs} activeTabId={orderTabs.activeTabId}
          onSelectTab={orderTabs.selectTab} onRequestCloseTab={handleRequestCloseTab} onRequestNewTab={() => setNewTabModalOpen(true)}
        />
      )}
      {!hasActiveTab ? (
        <NewOrderTabPrompt
          variant="inline"
          nextNumber={orderTabs.nextSequence}
          onLookupCustomerByPhone={onLookupCustomerByPhone}
          onConfirm={handleOpenTab}
        />
      ) : (
        <div className="grid w-full min-w-0 items-start gap-4 lg:grid-cols-12 lg:gap-5">
          <div className="min-w-0 lg:col-span-7">
            <CatalogPicker
              key={orderTabs.activeTabId} products={products} cartItems={orderTabs.draft.items}
              searchInputRef={searchInputRef} autoFocusSearch clearSearchSignal={clearSearchSignal}
              onAdd={handleAddAndFocusQty} onDecrement={orderTabs.decrementProduct} onTabToDelivery={focusDelivery}
            />
          </div>
          <div className="min-w-0 space-y-4 lg:col-span-5 lg:space-y-5">
            <DraftCartPanel
              items={orderTabs.draft.items} subtotalCents={orderTabs.totals.subtotalCents} focusRequest={focusQty}
              onIncrement={handleIncrementFromCart} onDecrement={orderTabs.decrementProduct}
              onSetQuantity={orderTabs.setProductQuantity} onUpdateUnitPrice={orderTabs.updateItemUnitPrice}
              onToggleGift={orderTabs.toggleItemGift} onUpdateNotes={orderTabs.updateItemNotes}
              onQtyEnter={focusAndClearSearch} onQtyZero={focusSearch} onTabToDelivery={focusDelivery} onClear={orderTabs.resetDraft}
            />
            <OrderCheckoutForm
              draft={orderTabs.draft} zones={zones} totals={orderTabs.totals} storeSettings={storeSettings}
              deliveryFirstFieldRef={deliveryFirstFieldRef} printOnSave={printOnSave}
              submitting={orderTabs.submitting}
              submitLabel={editingOrder ? 'Salvar alterações' : undefined}
              error={orderTabs.error}
              pendingFeeZoneIds={pendingFeeZoneIds}
              onUpdateField={orderTabs.updateField} onUpdateAddress={orderTabs.updateAddress}
              onSelectZone={orderTabs.selectZone} onSetFulfillmentType={orderTabs.setFulfillmentType}
              onSetPaymentMethod={orderTabs.setPaymentMethod} onTogglePrintOnSave={setPrintOnSave}
              onShiftTabToSearch={focusSearch}
              onLookupCustomerByPhone={onLookupCustomerByPhone}
              onApplyCustomerOrder={orderTabs.applyCustomerOrder}
              onMarkZoneFeePending={markZoneFeePending}
              onClearZoneFeePending={clearZoneFeePending}
              onSaveZone={onSaveZone}
              onCreateZoneInline={onCreateZoneInline}
              onSubmit={() => void handleSubmit()}
            />
          </div>
        </div>
      )}
      {newTabModalOpen && (
        <NewOrderTabPrompt
          variant="modal"
          nextNumber={orderTabs.nextSequence}
          onLookupCustomerByPhone={onLookupCustomerByPhone}
          onConfirm={handleOpenTab}
          onCancel={() => setNewTabModalOpen(false)}
        />
      )}
      {pendingCloseTab && <CloseOrderTabModal tab={pendingCloseTab} onCancel={() => setPendingCloseTab(null)} onConfirm={handleConfirmCloseTab} />}
    </div>
  );
}
