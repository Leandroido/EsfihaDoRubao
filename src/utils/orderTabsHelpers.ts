import type { OrderDraft, OrderDraftTab, OrderTabsState } from '@/src/types/order';
import { EMPTY_ORDER_DRAFT } from './orderDraftHelpers';

/** Chave do localStorage onde ficam salvas as abas abertas de novos pedidos. */
export const ORDER_TABS_STORAGE_KEY = 'esfihadorubao:order-tabs';

/** Estado inicial vazio sem nenhuma aba aberta. */
export const EMPTY_ORDER_TABS_STATE: OrderTabsState = { tabs: [], activeTabId: null, nextSequence: 1 };

/** Retorna o título exibido na aba, sincronizado com o nome do cliente. */
export function getOrderTabTitle(tab: OrderDraftTab): string {
  return tab.draft.customerName.trim() || tab.fallbackLabel;
}

/** Retorna o próximo número exibido no rótulo padrão "Pedido N". */
export function getNextOrderTabSequence(state: OrderTabsState): number {
  return state.tabs.length === 0 ? 1 : Math.max(1, state.nextSequence);
}

/** Cria uma nova aba de rascunho com nome opcional e rótulo de fallback. */
export function createOrderDraftTab(customerName: string, sequence: number): OrderDraftTab {
  const safeSeq = Math.max(1, Math.trunc(sequence));
  const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    fallbackLabel: `Pedido ${safeSeq}`,
    draft: { ...EMPTY_ORDER_DRAFT, customerName: customerName.trim(), address: { ...EMPTY_ORDER_DRAFT.address } },
  };
}

/** Abre uma nova aba de pedido e a torna ativa. */
export function appendOrderTab(state: OrderTabsState, customerName: string): OrderTabsState {
  const seq = getNextOrderTabSequence(state);
  const tab = createOrderDraftTab(customerName, seq);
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

/** Carrega com segurança as abas de pedidos salvas no localStorage. */
export function loadOrderTabsState(storageKey: string = ORDER_TABS_STORAGE_KEY): OrderTabsState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return EMPTY_ORDER_TABS_STATE;
    const parsed = JSON.parse(raw) as Partial<OrderTabsState>;
    if (!Array.isArray(parsed.tabs) || parsed.tabs.length === 0) return EMPTY_ORDER_TABS_STATE;
    const tabs: OrderDraftTab[] = parsed.tabs
      .filter((t): t is OrderDraftTab => Boolean(t && typeof t.id === 'string' && typeof t.fallbackLabel === 'string' && t.draft && typeof t.draft === 'object'))
      .map((t) => ({
        id: t.id,
        fallbackLabel: t.fallbackLabel,
        draft: { ...EMPTY_ORDER_DRAFT, ...t.draft, address: { ...EMPTY_ORDER_DRAFT.address, ...(t.draft.address ?? {}) } },
      }));
    if (tabs.length === 0) return EMPTY_ORDER_TABS_STATE;
    const activeTabId = tabs.some((t) => t.id === parsed.activeTabId) ? (parsed.activeTabId ?? tabs[0].id) : tabs[0].id;
    const nextSequence = typeof parsed.nextSequence === 'number' && Number.isFinite(parsed.nextSequence) ? Math.max(tabs.length + 1, Math.trunc(parsed.nextSequence)) : tabs.length + 1;
    return { tabs, activeTabId, nextSequence };
  } catch {
    return EMPTY_ORDER_TABS_STATE;
  }
}

/** Persiste o estado das abas de pedidos no localStorage. */
export function saveOrderTabsState(state: OrderTabsState, storageKey: string = ORDER_TABS_STORAGE_KEY): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Ignora erro se localStorage estiver indisponível ou cheio.
  }
}
