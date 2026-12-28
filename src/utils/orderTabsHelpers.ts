import type { DeliveryZone } from '@/src/types/catalog';
import type { Order, OrderDraft, OrderDraftTab, OrderTabsState } from '@/src/types/order';
import { EMPTY_ORDER_DRAFT } from './orderDraftHelpers';
import { EMPTY_ORDER_TABS_STATE, orderToDraft } from './orderTabsStorage';

export {
  EMPTY_ORDER_TABS_STATE,
  ORDER_TABS_STORAGE_KEY,
  loadOrderTabsState,
  orderToDraft,
  saveOrderTabsState,
} from './orderTabsStorage';

/** Retorna o título exibido na aba, sincronizado com o nome do cliente ou número do pedido em edição. */
export function getOrderTabTitle(tab: OrderDraftTab): string {
  if (tab.editingOrder) {
    return `#${tab.editingOrder.orderNumber}${tab.draft.customerName.trim() ? ` · ${tab.draft.customerName.trim()}` : ''}`;
  }
  return tab.draft.customerName.trim() || tab.fallbackLabel;
}

/** Retorna o próximo número exibido no rótulo padrão "Pedido N". */
export function getNextOrderTabSequence(state: OrderTabsState): number {
  return state.tabs.length === 0 ? 1 : Math.max(1, state.nextSequence);
}

/** Cria uma nova aba de rascunho com nome/telefone opcionais e rótulo de fallback. */
export function createOrderDraftTab(
  customerName: string,
  sequence: number,
  customerPhone = '',
  draftOverrides?: Partial<OrderDraft>,
): OrderDraftTab {
  const safeSeq = Math.max(1, Math.trunc(sequence));
  const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const resolvedName = customerName.trim() || draftOverrides?.customerName?.trim() || '';
  const resolvedPhone = customerPhone.trim() || draftOverrides?.customerPhone?.trim() || '';
  return {
    id,
    fallbackLabel: `Pedido ${safeSeq}`,
    draft: {
      ...EMPTY_ORDER_DRAFT,
      ...draftOverrides,
      customerName: resolvedName,
      customerPhone: resolvedPhone,
      address: { ...EMPTY_ORDER_DRAFT.address, ...(draftOverrides?.address ?? {}) },
    },
  };
}

/** Abre uma aba de edição para um pedido existente (ou foca e atualiza a aba se já estiver aberta). */
export function appendOrderEditTab(state: OrderTabsState, order: Order, zones: DeliveryZone[]): OrderTabsState {
  const existing = state.tabs.find((tab) => tab.editingOrder?.id === order.id);
  const nextDraft = orderToDraft(order, zones);
  const editingMeta = {
    id: order.id, orderNumber: order.orderNumber, operationDate: order.operationDate, ownerId: order.ownerId, createdAt: order.createdAt,
    paymentMethod: order.paymentMethod, creditPaid: order.creditPaid,
    motoboyExpenseTypeId: order.motoboyExpenseTypeId ?? null, motoboyName: order.motoboyName ?? null, motoboyFeeAppliedCents: order.motoboyFeeAppliedCents ?? 0,
  };
  if (existing) {
    return { ...state, activeTabId: existing.id, tabs: state.tabs.map((t) => (t.id === existing.id ? { ...t, draft: nextDraft, editingOrder: editingMeta } : t)) };
  }
  const tab: OrderDraftTab = { id: `edit-${order.id}`, fallbackLabel: `#${order.orderNumber}`, draft: nextDraft, editingOrder: editingMeta };
  return { tabs: [...state.tabs, tab], activeTabId: tab.id, nextSequence: getNextOrderTabSequence(state) };
}

/** Abre uma nova aba de pedido e a torna ativa. */
export function appendOrderTab(
  state: OrderTabsState,
  customerName: string,
  customerPhone = '',
  draftOverrides?: Partial<OrderDraft>,
): OrderTabsState {
  const seq = getNextOrderTabSequence(state);
  const tab = createOrderDraftTab(customerName, seq, customerPhone, draftOverrides);
  return { tabs: [...state.tabs, tab], activeTabId: tab.id, nextSequence: seq + 1 };
}

/** Atualiza o rascunho de uma aba específica mantendo as demais intactas. */
export function updateOrderTabDraft(
  state: OrderTabsState,
  tabId: string,
  updater: (draft: OrderDraft) => OrderDraft,
): OrderTabsState {
  return { ...state, tabs: state.tabs.map((tab) => (tab.id === tabId ? { ...tab, draft: updater(tab.draft) } : tab)) };
}

/** Fecha uma aba e seleciona a vizinha; ao fechar a última, reinicia a sequência em 1. */
export function closeOrderTab(state: OrderTabsState, tabId: string): OrderTabsState {
  const index = state.tabs.findIndex((tab) => tab.id === tabId);
  if (index === -1) return state;
  const tabs = state.tabs.filter((tab) => tab.id !== tabId);
  if (tabs.length === 0) return EMPTY_ORDER_TABS_STATE;
  const activeTabId = state.activeTabId === tabId ? tabs[Math.min(index, tabs.length - 1)].id : state.activeTabId;
  return { ...state, tabs, activeTabId };
}
