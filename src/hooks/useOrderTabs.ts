import { useEffect, useMemo, useState } from 'react';
import type { DeliveryZone, Product } from '@/src/types/catalog';
import type { CustomerLookupResult } from '@/src/types/customer';
import type { FulfillmentType, Order, OrderAddress, OrderDraft, OrderInput, PaymentMethod } from '@/src/types/order';
import { createOrder, updateOrder } from '@/src/services/orderService';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import {
  addProductToItems, decrementProductInItems, EMPTY_ORDER_DRAFT, setProductQuantityInItems,
  toggleItemGiftInItems, updateItemNoteInItems, updateItemUnitPriceInItems,
} from '@/src/utils/orderDraftHelpers';
import { buildOrderTotals } from '@/src/utils/orderMath';
import {
  appendOrderEditTab, appendOrderTab, closeOrderTab, getNextOrderTabSequence, loadOrderTabsState,
  ORDER_TABS_STORAGE_KEY, saveOrderTabsState, updateOrderTabDraft,
} from '@/src/utils/orderTabsHelpers';
import { validateOrderInput } from '@/src/utils/validation';
import { findZoneByNeighborhood } from '@/src/utils/zoneLookup';

/** Gerencia múltiplas abas de rascunho de pedido persistidas em localStorage e envio/edição no Firestore. */
export function useOrderTabs(
  ownerId: string | undefined,
  zones: DeliveryZone[],
  onUpsertCustomer?: (ownerId: string, input: OrderInput, deliveryNotes?: string) => Promise<void>,
) {
  const [state, setState] = useState(() => loadOrderTabsState(ORDER_TABS_STORAGE_KEY));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { saveOrderTabsState(state, ORDER_TABS_STORAGE_KEY); }, [state]);

  const activeTab = useMemo(
    () => state.tabs.find((tab) => tab.id === state.activeTabId) ?? state.tabs[0] ?? null,
    [state.tabs, state.activeTabId],
  );
  const draft = activeTab?.draft ?? EMPTY_ORDER_DRAFT;
  const activeTabId = activeTab?.id ?? null;

  const deliveryFeeCents = useMemo(() => {
    if (draft.fulfillmentType === 'retirada') return 0;
    if (draft.selectedZoneId && draft.selectedZoneId !== 'custom') return zones.find((z) => z.id === draft.selectedZoneId)?.feeCents ?? 0;
    return parseReaisToCents(draft.customFeeText) ?? 0;
  }, [draft.fulfillmentType, draft.selectedZoneId, draft.customFeeText, zones]);

  const changeForCents = useMemo(
    () => (draft.paymentMethod === 'dinheiro' ? parseReaisToCents(draft.changeForText) : null),
    [draft.paymentMethod, draft.changeForText],
  );
  const discountCents = useMemo(() => parseReaisToCents(draft.discountText) ?? 0, [draft.discountText]);
  const totals = useMemo(
    () => buildOrderTotals(draft.items, deliveryFeeCents, draft.paymentMethod, changeForCents, discountCents),
    [draft.items, deliveryFeeCents, draft.paymentMethod, changeForCents, discountCents],
  );

  const patchActive = (updater: (current: OrderDraft) => OrderDraft) => {
    setError(null);
    setState((prev) => {
      const targetId = prev.activeTabId ?? prev.tabs[0]?.id;
      return targetId ? updateOrderTabDraft(prev, targetId, updater) : prev;
    });
  };

  const buildCustomerDraftOverrides = (
    customerName: string,
    customerPhone: string,
    matched: CustomerLookupResult,
  ): Partial<OrderDraft> => {
    const matchedZone = findZoneByNeighborhood(zones, matched.address.neighborhood);
    return {
      customerName: customerName.trim() || matched.customerName,
      customerPhone: customerPhone.trim() || matched.customerPhone,
      customerDeliveryNotes: matched.deliveryNotes ?? '',
      address: {
        cep: matched.address.cep ?? '',
        city: matched.address.city ?? '',
        state: matched.address.state ?? '',
        street: matched.address.street ?? '',
        number: matched.address.number ?? '',
        neighborhood: matchedZone ? matchedZone.neighborhood : (matched.address.neighborhood ?? ''),
        complement: matched.address.complement ?? '',
      },
      selectedZoneId: matchedZone
        ? matchedZone.id
        : matched.deliveryFeeCents > 0
          ? 'custom'
          : '',
      customFeeText: !matchedZone && matched.deliveryFeeCents > 0
        ? formatCentsToInput(matched.deliveryFeeCents)
        : '',
    };
  };

  const openTab = (customerName: string, customerPhone = '', matchedCustomer?: CustomerLookupResult | null) => {
    setError(null);
    const draftOverrides = matchedCustomer
      ? buildCustomerDraftOverrides(customerName, customerPhone, matchedCustomer)
      : undefined;
    setState((prev) => appendOrderTab(prev, customerName, customerPhone, draftOverrides));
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
  const updateField = <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => patchActive((p) => ({ ...p, [field]: value }));
  const updateAddress = <K extends keyof OrderAddress>(field: K, value: string) => patchActive((p) => ({ ...p, address: { ...p.address, [field]: value } }));
  const selectZone = (zoneId: string, neighborhoodOverride?: string) => {
    const zone = zones.find((z) => z.id === zoneId);
    const nextNeighborhood = neighborhoodOverride ?? zone?.neighborhood;
    patchActive((p) => ({
      ...p,
      selectedZoneId: zoneId,
      address: nextNeighborhood !== undefined && zoneId !== 'custom'
        ? { ...p.address, neighborhood: nextNeighborhood }
        : p.address,
    }));
  };
  const applyCustomerOrder = (matched: CustomerLookupResult) => {
    patchActive((p) => ({
      ...p,
      ...buildCustomerDraftOverrides('', p.customerPhone, matched),
    }));
  };
  const setFulfillmentType = (fulfillmentType: FulfillmentType) => patchActive((p) => ({ ...p, fulfillmentType }));
  const setPaymentMethod = (method: PaymentMethod) => patchActive((p) => ({ ...p, paymentMethod: method, changeForText: method === 'dinheiro' ? p.changeForText : '' }));
  const resetDraft = () => patchActive((p) => ({ ...EMPTY_ORDER_DRAFT, customerName: p.customerName, address: { ...EMPTY_ORDER_DRAFT.address } }));

  const submitOrder = async (): Promise<Order | null> => {
    if (!ownerId) { setError('Você precisa estar autenticado para registrar pedidos.'); return null; }
    if (!activeTab) return null;
    const targetTabId = activeTab.id;
    const editingMeta = activeTab.editingOrder;
    const rawDiscountCents = draft.discountText.trim() ? parseReaisToCents(draft.discountText) : 0;
    if (rawDiscountCents === null) { setError('Informe um desconto válido.'); return null; }
    const channel = draft.channel ?? 'loja';
    const isAppChannel = channel === '99' || channel === 'ifood';
    const rawProfitText = (draft.appNetProfitText ?? '').trim();
    const parsedAppProfit = isAppChannel && rawProfitText ? parseReaisToCents(rawProfitText) : undefined;
    if (parsedAppProfit === null) { setError('Informe um valor válido para o lucro presumido do app.'); return null; }
    const payload = {
      channel,
      fulfillmentType: draft.fulfillmentType, items: draft.items,
      customerName: draft.customerName, customerPhone: draft.customerPhone,
      address: draft.address, deliveryFeeCents, discountCents: rawDiscountCents,
      ...(parsedAppProfit !== undefined ? { appNetProfitCents: parsedAppProfit } : {}),
      paymentMethod: draft.paymentMethod, changeForCents, notes: draft.notes,
    };
    const validationError = validateOrderInput(payload);
    if (validationError) { setError(validationError); return null; }
    setSubmitting(true); setError(null);
    try {
      const saved = editingMeta
        ? await updateOrder(editingMeta, payload)
        : await createOrder(ownerId, payload);
      if (onUpsertCustomer) {
        void onUpsertCustomer(ownerId, payload, draft.customerDeliveryNotes);
      }
      setState((prev) => closeOrderTab(prev, targetTabId));
      return saved;
    } catch {
      setError('Não foi possível salvar o pedido. Verifique sua conexão.');
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  return {
    tabs: state.tabs, activeTab, activeTabId, nextSequence: getNextOrderTabSequence(state),
    draft, totals, deliveryFeeCents, changeForCents, submitting, error,
    openTab, openEditTab, selectTab, closeTab, addProduct, decrementProduct, setProductQuantity,
    updateItemUnitPrice, toggleItemGift, updateItemNotes, updateField, updateAddress,
    selectZone, applyCustomerOrder, setFulfillmentType, setPaymentMethod, resetDraft, submitOrder,
  };
}
