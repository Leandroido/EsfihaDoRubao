import { useEffect, useMemo, useRef, useState } from 'react';
import type { DeliveryZone, Product } from '@/src/types/catalog';
import type { CustomerLookupResult } from '@/src/types/customer';
import type { FulfillmentType, Order, OrderAddress, OrderDraft, OrderInput, PaymentMethod } from '@/src/types/order';
import type { PackagingBreakdownItem } from '@/src/types/packaging';
import { createOrder, updateOrder } from '@/src/services/orderService';
import { recordErrorLog } from '@/src/services/errorLogService';
import { formatSignedCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { addProductToItems, decrementProductInItems, EMPTY_ORDER_DRAFT, setProductQuantityInItems, toggleItemGiftInItems, updateItemNoteInItems, updateItemUnitPriceInItems } from '@/src/utils/orderDraftHelpers';
import { buildOrderTotals, calculateAppDiscountCents, calculateItemsSubtotalCents, isAppOrderChannel } from '@/src/utils/orderMath';
import { formatOrderSaveError } from '@/src/utils/orderSubmitError';
import { appendOrderEditTab, appendOrderTab, closeOrderTab, getNextOrderTabSequence, loadOrderTabsState, ORDER_TABS_STORAGE_KEY, saveOrderTabsState, updateOrderTabDraft } from '@/src/utils/orderTabsHelpers';
import { buildCustomerDraftOverrides, buildValidatedOrderPayload, resolveDraftDeliveryFeeCents } from '@/src/utils/orderTabsSubmitHelpers';
import { reconcileOrderTabsWithZones } from '@/src/utils/orderTabsZoneSync';

/** Gerencia múltiplas abas de rascunho de pedido persistidas em localStorage e envio/edição no Firestore. */
export function useOrderTabs(
  ownerId: string | undefined, zones: DeliveryZone[],
  onUpsertCustomer?: (ownerId: string, input: OrderInput, deliveryNotes?: string) => Promise<void>,
) {
  const [state, setState] = useState(() => reconcileOrderTabsWithZones(loadOrderTabsState(ORDER_TABS_STORAGE_KEY), zones));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => { setState((prev) => reconcileOrderTabsWithZones(prev, zones)); }, [zones]);
  useEffect(() => { saveOrderTabsState(state, ORDER_TABS_STORAGE_KEY); }, [state]);
  useEffect(() => {
    const flushState = () => saveOrderTabsState(stateRef.current, ORDER_TABS_STORAGE_KEY);
    const onVisibilityChange = () => { if (document.visibilityState === 'hidden') flushState(); };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushState);
    return () => { document.removeEventListener('visibilitychange', onVisibilityChange); window.removeEventListener('pagehide', flushState); };
  }, []);

  const activeTab = useMemo(() => state.tabs.find((t) => t.id === state.activeTabId) ?? state.tabs[0] ?? null, [state.tabs, state.activeTabId]);
  const draft = activeTab?.draft ?? EMPTY_ORDER_DRAFT;
  const activeTabId = activeTab?.id ?? null;

  const deliveryFeeCents = useMemo(() => resolveDraftDeliveryFeeCents(draft, zones), [draft, zones]);
  const changeForCents = useMemo(() => (draft.paymentMethod === 'dinheiro' ? parseReaisToCents(draft.changeForText) : null), [draft.paymentMethod, draft.changeForText]);
  const isAppChannel = isAppOrderChannel(draft.channel), isAppCash = isAppChannel && draft.paymentMethod === 'dinheiro';
  const parsedAppProfit = useMemo(() => (isAppChannel ? parseReaisToCents(draft.appNetProfitText ?? '') : null), [isAppChannel, draft.appNetProfitText]);
  const parsedCustomerPaid = useMemo(() => (isAppCash ? parseReaisToCents(draft.appCustomerPaidText ?? '') : null), [isAppCash, draft.appCustomerPaidText]);
  const itemsSubtotalCents = useMemo(() => calculateItemsSubtotalCents(draft.items), [draft.items]);
  const autoAppDiscountCents = useMemo(() => (isAppChannel && parsedAppProfit !== null && (itemsSubtotalCents + deliveryFeeCents > 0 || parsedAppProfit === 0)
    ? calculateAppDiscountCents(itemsSubtotalCents, deliveryFeeCents, parsedAppProfit) : null), [isAppChannel, parsedAppProfit, itemsSubtotalCents, deliveryFeeCents]);
  const discountCents = useMemo(() => (isAppChannel ? (autoAppDiscountCents ?? 0) : (parseReaisToCents(draft.discountText) ?? 0)), [isAppChannel, autoAppDiscountCents, draft.discountText]);
  const effectiveDiscountText = useMemo(() => (autoAppDiscountCents !== null ? formatSignedCentsToInput(autoAppDiscountCents) : draft.discountText), [autoAppDiscountCents, draft.discountText]);
  const totals = useMemo(() => buildOrderTotals(draft.items, deliveryFeeCents, draft.paymentMethod, changeForCents, discountCents, isAppChannel, isAppCash ? (parsedCustomerPaid ?? 0) : undefined), [draft.items, deliveryFeeCents, draft.paymentMethod, changeForCents, discountCents, isAppChannel, isAppCash, parsedCustomerPaid]);

  const patchActive = (updater: (current: OrderDraft) => OrderDraft) => {
    setError(null);
    setState((prev) => {
      const targetId = prev.activeTabId ?? prev.tabs[0]?.id;
      return targetId ? updateOrderTabDraft(prev, targetId, updater) : prev;
    });
  };

  const openTab = (customerName: string, customerPhone = '', matchedCustomer?: CustomerLookupResult | null) => {
    setError(null);
    const overrides = matchedCustomer ? buildCustomerDraftOverrides(customerName, customerPhone, matchedCustomer, zones) : undefined;
    setState((prev) => appendOrderTab(prev, customerName, customerPhone, overrides));
  };
  const openEditTab = (order: Order) => { setError(null); setState((prev) => appendOrderEditTab(prev, order, zones)); };
  const selectTab = (tabId: string) => { setError(null); setState((prev) => ({ ...prev, activeTabId: tabId })); };
  const closeTab = (tabId: string) => { setError(null); setState((prev) => closeOrderTab(prev, tabId)); };
  const addProduct = (product: Product) => patchActive((p) => ({ ...p, items: addProductToItems(p.items, product) }));
  const decrementProduct = (productId: string) => patchActive((p) => ({ ...p, items: decrementProductInItems(p.items, productId) }));
  const setProductQuantity = (productId: string, quantity: number) => patchActive((p) => ({ ...p, items: setProductQuantityInItems(p.items, productId, quantity) }));
  const updateItemUnitPrice = (productId: string, unitPriceCents: number) => patchActive((p) => ({ ...p, items: updateItemUnitPriceInItems(p.items, productId, unitPriceCents) }));
  const toggleItemGift = (productId: string, fallbackPriceCents?: number) => patchActive((p) => ({ ...p, items: toggleItemGiftInItems(p.items, productId, fallbackPriceCents) }));
  const updateItemNotes = (productId: string, notes: string) => patchActive((p) => ({ ...p, items: updateItemNoteInItems(p.items, productId, notes) }));
  const updateField = <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => patchActive((p) => {
    if (field === 'channel') return (value === '99' || value === 'ifood') ? { ...p, channel: value, paymentMethod: value, changeForText: '' } : { ...p, channel: 'loja', paymentMethod: isAppOrderChannel(p.paymentMethod) ? 'pix' : p.paymentMethod, discountText: p.discountText.trim().startsWith('-') ? '' : p.discountText };
    return { ...p, [field]: value };
  });
  const updateAddress = <K extends keyof OrderAddress>(field: K, value: string) => patchActive((p) => ({ ...p, address: { ...p.address, [field]: value } }));
  const selectZone = (zoneId: string, neighborhoodOverride?: string) => {
    const nextNeighborhood = neighborhoodOverride ?? zones.find((z) => z.id === zoneId)?.neighborhood;
    patchActive((p) => ({ ...p, selectedZoneId: zoneId, address: nextNeighborhood !== undefined && zoneId !== 'custom' ? { ...p.address, neighborhood: nextNeighborhood } : p.address }));
  };
  const applyCustomerOrder = (matched: CustomerLookupResult) => patchActive((p) => ({ ...p, ...buildCustomerDraftOverrides('', p.customerPhone, matched, zones) }));
  const setFulfillmentType = (fulfillmentType: FulfillmentType) => patchActive((p) => ({ ...p, fulfillmentType }));
  const setPaymentMethod = (method: PaymentMethod) => patchActive((p) => (isAppOrderChannel(p.channel) && method !== p.channel && method !== 'dinheiro' ? p : { ...p, paymentMethod: method, changeForText: method === 'dinheiro' ? p.changeForText : '' }));
  const resetDraft = () => patchActive((p) => ({ ...EMPTY_ORDER_DRAFT, customerName: p.customerName, address: { ...EMPTY_ORDER_DRAFT.address } }));
  const validateCurrentDraft = (customerNameOverride?: string): string | null => buildValidatedOrderPayload({ draft, deliveryFeeCents, changeForCents, customerNameOverride }).error;

  const submitOrder = async (options?: { customerNameOverride?: string; estimatedTotalMinutes?: number; operationDate?: string; packagingCostCents?: number; packagingBreakdown?: PackagingBreakdownItem[] }): Promise<Order | null> => {
    if (!ownerId) { setError('Você precisa estar autenticado para registrar pedidos.'); return null; }
    if (!activeTab) return null;
    const { payload, error: validationError } = buildValidatedOrderPayload({ draft, deliveryFeeCents, changeForCents, customerNameOverride: options?.customerNameOverride });
    if (!payload || validationError) { setError(validationError); return null; }
    const payloadToSave: OrderInput = { ...payload, ...(options?.estimatedTotalMinutes !== undefined ? { estimatedTotalMinutes: options.estimatedTotalMinutes } : {}), ...(options?.operationDate ? { operationDate: options.operationDate } : {}), ...(options?.packagingCostCents !== undefined ? { packagingCostCents: options.packagingCostCents } : {}), ...(options?.packagingBreakdown !== undefined ? { packagingBreakdown: options.packagingBreakdown } : {}) };
    setSubmitting(true); setError(null);
    try {
      const saved = activeTab.editingOrder ? await updateOrder(activeTab.editingOrder, payloadToSave) : await createOrder(ownerId, payloadToSave);
      if (onUpsertCustomer) void onUpsertCustomer(ownerId, payloadToSave, draft.customerDeliveryNotes);
      setState((prev) => closeOrderTab(prev, activeTab.id));
      return saved;
    } catch (err) {
      if (!(err instanceof Error && err.message.startsWith('{"error":'))) {
        const msg = err instanceof Error ? err.message : String(err);
        recordErrorLog({ source: 'app', message: msg, details: err instanceof Error && err.stack ? err.stack : msg });
      }
      setError(formatOrderSaveError(err, Boolean(activeTab.editingOrder)));
      return null;
    } finally { setSubmitting(false); }
  };
  return {
    tabs: state.tabs, activeTab, activeTabId, nextSequence: getNextOrderTabSequence(state),
    draft, totals, deliveryFeeCents, changeForCents, effectiveDiscountText, isAutoDiscount: autoAppDiscountCents !== null,
    submitting, error, setError, openTab, openEditTab, selectTab, closeTab, addProduct, decrementProduct, setProductQuantity,
    updateItemUnitPrice, toggleItemGift, updateItemNotes, updateField, updateAddress, selectZone, applyCustomerOrder,
    setFulfillmentType, setPaymentMethod, resetDraft, validateCurrentDraft, submitOrder,
  };
}
