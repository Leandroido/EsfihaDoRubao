import { useEffect, useMemo, useRef, useState } from 'react';
import { CatalogPicker } from '@/src/components/CatalogPicker';
import { DraftCartPanel } from '@/src/components/DraftCartPanel';
import { NewOrderHeader } from '@/src/components/NewOrderHeader';
import { NewOrderModals } from '@/src/components/NewOrderModals';
import { NewOrderTabPrompt } from '@/src/components/NewOrderTabPrompt';
import { OrderCheckoutForm } from '@/src/components/OrderCheckoutForm';
import { useDailyEsfiheiros } from '@/src/hooks/useDailyEsfiheiros';
import { useNewOrderSubmit } from '@/src/hooks/useNewOrderSubmit';
import { useOrderTabs } from '@/src/hooks/useOrderTabs';
import { usePendingZoneFees } from '@/src/hooks/usePendingZoneFees';
import type { DeliveryZone, DeliveryZoneInput, Ingredient, Product } from '@/src/types/catalog';
import type { CustomerLookupResult, CustomerRecord } from '@/src/types/customer';
import type { Order, OrderDraftTab, OrderInput, OrderItem } from '@/src/types/order';
import type { PackagingRule } from '@/src/types/packaging';
import type { StoreSettings } from '@/src/types/settings';
import { calculateDeliveryEtaMinutes, calculatePrepTimeMinutes, resolveProductPrepWeight, resolveZoneDeliveryMinutes } from '@/src/utils/prepTimeMath';
import { isValidOperationDateIso } from '@/src/utils/storeSettingsMapper';

interface NewOrderPageProps {
  ownerId: string; products: Product[]; zones: DeliveryZone[]; storeSettings: StoreSettings | null; ingredients?: Ingredient[]; packagingRules?: PackagingRule[];
  focusSignal?: number; editOrderRequest?: { order: Order; seq: number } | null; onConsumeEditRequest?: () => void;
  onLookupCustomerByPhone?: (phone: string) => Promise<CustomerLookupResult | null>;
  onGetCustomerRecordByPhone?: (phone: string) => Promise<CustomerRecord | null>;
  onUpsertCustomer?: (ownerId: string, input: OrderInput, deliveryNotes?: string) => Promise<void>;
  onSaveZone?: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCreateZoneInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
  onOrderCreated: (order: Order, shouldPrint: boolean) => void;
  onTestPrint?: () => void;
}

/** Tela de lançamento rápido com múltiplas abas de pedidos salvas em localStorage e edição de pedidos reabertos. */
export function NewOrderPage(props: NewOrderPageProps) {
  const { ownerId, products, zones, storeSettings, focusSignal = 0, editOrderRequest = null } = props;
  const [printOnSave, setPrintOnSave] = useState(true), [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [newTabModalOpen, setNewTabModalOpen] = useState(false), [pendingCloseTab, setPendingCloseTab] = useState<OrderDraftTab | null>(null);
  const [focusQty, setFocusQty] = useState<{ productId: string; seq: number } | null>(null), [clearSearchSignal, setClearSearchSignal] = useState(0);
  const { pendingFeeZoneIds, togglePendingZoneFee } = usePendingZoneFees(zones);
  const searchInputRef = useRef<HTMLInputElement>(null), phoneInputRef = useRef<HTMLInputElement>(null);
  const zoneFocusRef = useRef<(() => void) | null>(null), checkoutFirstFocusRef = useRef<(() => void) | null>(null);
  const lastEditSeqRef = useRef(0);
  const orderTabs = useOrderTabs(ownerId, zones, props.onUpsertCustomer);
  const hasActiveTab = orderTabs.activeTab !== null, editingOrder = orderTabs.activeTab?.editingOrder;
  const activeOperationDate = storeSettings?.shiftStatus === 'open' && isValidOperationDateIso(storeSettings.activeOperationDate) ? storeSettings.activeOperationDate.trim() : undefined;
  const isShiftOpen = Boolean(activeOperationDate);
  const dailyEsfiheiros = useDailyEsfiheiros(ownerId, activeOperationDate ?? '', isShiftOpen);
  const kitchenSettings = useMemo(() => ({ ...(storeSettings ?? {}), activeEsfiheirosCount: dailyEsfiheiros.activeCount }), [storeSettings, dailyEsfiheiros.activeCount]);
  const isSelectedZonePending = Boolean(orderTabs.draft.selectedZoneId && orderTabs.draft.selectedZoneId !== 'custom' && pendingFeeZoneIds.includes(orderTabs.draft.selectedZoneId));

  const etaInfo = useMemo(() => {
    const load = orderTabs.draft.items.reduce((sum, item) => sum + resolveProductPrepWeight(products.find((p) => p.id === item.productId) ?? item) * item.quantity, 0);
    const prepMinutes = calculatePrepTimeMinutes(0, load, kitchenSettings);
    if (orderTabs.draft.fulfillmentType === 'retirada') return { etaMinutes: prepMinutes, prepMinutes, deliveryMinutes: undefined, usedDefaultZone: false };
    const neigh = orderTabs.draft.address.neighborhood.trim().toLowerCase();
    const zone = zones.find((z) => z.id === orderTabs.draft.selectedZoneId) ?? (neigh ? zones.find((z) => z.neighborhood.trim().toLowerCase() === neigh) : undefined);
    const deliveryMinutes = resolveZoneDeliveryMinutes(zone, storeSettings);
    return { etaMinutes: calculateDeliveryEtaMinutes({ prepMinutes, stops: [{ minutes: deliveryMinutes, region: zone?.region }] }), prepMinutes, deliveryMinutes, usedDefaultZone: !(typeof zone?.estimatedDeliveryMinutes === 'number' && zone.estimatedDeliveryMinutes > 0) };
  }, [orderTabs.draft.items, orderTabs.draft.fulfillmentType, orderTabs.draft.selectedZoneId, orderTabs.draft.address.neighborhood, products, zones, storeSettings, kitchenSettings]);
  const submit = useNewOrderSubmit({
    activeTab: orderTabs.activeTab, draft: orderTabs.draft, deliveryFeeCents: orderTabs.deliveryFeeCents, printOnSave,
    isModalOpen: newTabModalOpen || Boolean(pendingCloseTab), isShiftOpen, activeOperationDate, products, ingredients: props.ingredients, packagingRules: props.packagingRules, phoneInputRef, zoneFocusRef,
    validateCurrentDraft: orderTabs.validateCurrentDraft, updateField: orderTabs.updateField, setError: orderTabs.setError, closeTab: orderTabs.closeTab,
    submitOrder: (opts) => orderTabs.submitOrder({ ...opts, estimatedTotalMinutes: etaInfo.etaMinutes }),
    onGetCustomerRecordByPhone: props.onGetCustomerRecordByPhone, onOrderCreated: props.onOrderCreated, onSuccessMessage: setSuccessMsg,
  });
  useEffect(() => {
    if (!editOrderRequest || editOrderRequest.seq === lastEditSeqRef.current) return;
    lastEditSeqRef.current = editOrderRequest.seq;
    setSuccessMsg(null);
    orderTabs.openEditTab(editOrderRequest.order);
    props.onConsumeEditRequest?.();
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

  const focusCheckoutStart = () => checkoutFirstFocusRef.current?.(), focusSearch = () => { searchInputRef.current?.focus(); searchInputRef.current?.select(); };
  const handleOpenTab = (customerName: string, customerPhone = '', matched?: CustomerLookupResult | null) => { setSuccessMsg(null); setNewTabModalOpen(false); orderTabs.openTab(customerName, customerPhone, matched); };
  const handleIncrementFromCart = (item: OrderItem) => orderTabs.addProduct(
    products.find((p) => p.id === item.productId) ?? { id: item.productId, name: item.productName, category: 'outros', priceCents: item.unitPriceCents, active: true, ownerId, createdAt: '', updatedAt: '' },
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-5">
      <NewOrderHeader
        editingOrder={editingOrder} shiftClosed={!isShiftOpen} successMsg={successMsg} tabs={orderTabs.tabs} activeTabId={orderTabs.activeTabId}
        onSelectTab={orderTabs.selectTab} onRequestCloseTab={(t) => (t.draft.items.length > 0 ? setPendingCloseTab(t) : orderTabs.closeTab(t.id))} onRequestNewTab={() => setNewTabModalOpen(true)}
        onCancelEditTab={editingOrder ? submit.handleCancelEdit : undefined}
        onTestPrint={props.onTestPrint}
      />
      {!hasActiveTab ? (
        <NewOrderTabPrompt variant="inline" nextNumber={orderTabs.nextSequence} onLookupCustomerByPhone={props.onLookupCustomerByPhone} onConfirm={handleOpenTab} />
      ) : (
        <div className="grid w-full min-w-0 items-start gap-4 lg:grid-cols-12 lg:gap-5">
          <div className="min-w-0 lg:col-span-7">
            <CatalogPicker
              key={orderTabs.activeTabId} products={products} cartItems={orderTabs.draft.items} searchInputRef={searchInputRef} autoFocusSearch clearSearchSignal={clearSearchSignal}
              onAdd={(p) => { orderTabs.addProduct(p); setFocusQty((prev) => ({ productId: p.id, seq: (prev?.seq ?? 0) + 1 })); }}
              onDecrement={orderTabs.decrementProduct} onTabToDelivery={focusCheckoutStart}
            />
          </div>
          <div className="min-w-0 space-y-4 lg:col-span-5 lg:space-y-5">
            <DraftCartPanel
              items={orderTabs.draft.items} subtotalCents={orderTabs.totals.subtotalCents} focusRequest={focusQty}
              onIncrement={handleIncrementFromCart} onDecrement={orderTabs.decrementProduct} onSetQuantity={orderTabs.setProductQuantity}
              onUpdateUnitPrice={orderTabs.updateItemUnitPrice} onToggleGift={orderTabs.toggleItemGift} onUpdateNotes={orderTabs.updateItemNotes}
              onQtyEnter={() => { setClearSearchSignal((n) => n + 1); searchInputRef.current?.focus(); }}
              onQtyZero={focusSearch} onTabToDelivery={focusCheckoutStart} onClear={orderTabs.resetDraft}
            />
            <OrderCheckoutForm
              draft={orderTabs.draft} zones={zones} totals={orderTabs.totals} storeSettings={storeSettings}
              discountTextOverride={orderTabs.effectiveDiscountText} isAutoDiscount={orderTabs.isAutoDiscount} etaInfo={etaInfo}
              phoneInputRef={phoneInputRef} checkoutFirstFocusRef={checkoutFirstFocusRef}
              printOnSave={printOnSave} submitting={orderTabs.submitting} submitDisabled={!editingOrder && !isShiftOpen} submitLabel={editingOrder ? 'Salvar alterações' : undefined}
              error={orderTabs.error} pendingFeeZoneIds={pendingFeeZoneIds} zoneFocusRef={zoneFocusRef}
              onUpdateField={orderTabs.updateField} onUpdateAddress={orderTabs.updateAddress} onSelectZone={orderTabs.selectZone}
              onSetFulfillmentType={orderTabs.setFulfillmentType} onSetPaymentMethod={orderTabs.setPaymentMethod}
              onTogglePrintOnSave={setPrintOnSave} onShiftTabToSearch={focusSearch} onLookupCustomerByPhone={props.onLookupCustomerByPhone}
              onGetCustomerRecordByPhone={props.onGetCustomerRecordByPhone} onApplyCustomerOrder={orderTabs.applyCustomerOrder}
              onMarkZoneFeePending={(id) => togglePendingZoneFee(id, true)} onClearZoneFeePending={(id) => togglePendingZoneFee(id, false)}
              onSaveZone={props.onSaveZone} onCreateZoneInline={props.onCreateZoneInline}
              onCancelEdit={editingOrder ? submit.handleCancelEdit : undefined} onSubmit={() => void submit.handleSubmit(false, false)}
            />
          </div>
        </div>
      )}
      <NewOrderModals
        newTabModalOpen={newTabModalOpen} nextSequence={orderTabs.nextSequence} pendingCloseTab={pendingCloseTab}
        creditConfirmOpen={submit.creditConfirmOpen} zeroFeeConfirmOpen={submit.zeroFeeConfirmOpen}
        customerName={orderTabs.draft.customerName.trim()} customerPhone={orderTabs.draft.customerPhone.trim()}
        neighborhood={orderTabs.draft.address.neighborhood} isSelectedZonePending={isSelectedZonePending}
        onLookupCustomerByPhone={props.onLookupCustomerByPhone} onOpenTab={handleOpenTab} onCancelNewTab={() => setNewTabModalOpen(false)}
        onCancelCloseTab={() => setPendingCloseTab(null)} onConfirmCloseTab={(id) => { orderTabs.closeTab(id); setPendingCloseTab(null); }}
        onCancelCreditConfirm={submit.handleCancelCreditConfirm} onConfirmCreditCustomer={submit.handleConfirmCreditCustomer}
        onCancelZeroFee={submit.handleCancelZeroFee} onConfirmZeroFee={submit.handleConfirmZeroFee}
      />
    </div>
  );
}
