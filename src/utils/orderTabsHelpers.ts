import type { DeliveryZone } from '@/src/types/catalog';
import type { Order, OrderDraft, OrderDraftTab, OrderTabsState } from '@/src/types/order';
import { formatCentsToInput } from './currency';
import { DEFAULT_CITY, DEFAULT_STATE } from './addressUtils';
import { EMPTY_ORDER_DRAFT } from './orderDraftHelpers';

/** Chave do localStorage onde ficam salvas as abas abertas de novos pedidos. */
export const ORDER_TABS_STORAGE_KEY = 'esfihadorubao:order-tabs';

/** Estado inicial vazio sem nenhuma aba aberta. */
export const EMPTY_ORDER_TABS_STATE: OrderTabsState = { tabs: [], activeTabId: null, nextSequence: 1 };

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

/** Converte um pedido salvo em rascunho editável preservando itens, taxas, desconto e troco. */
export function orderToDraft(order: Order, zones: DeliveryZone[]): OrderDraft {
  const isPickup = order.fulfillmentType === 'retirada';
  const matchedZone = !isPickup
    ? zones.find(
        (z) =>
          z.active &&
          z.feeCents === order.deliveryFeeCents &&
          z.neighborhood.trim().toLowerCase() === order.address.neighborhood.trim().toLowerCase(),
      )
    : undefined;
  const selectedZoneId = isPickup
    ? ''
    : matchedZone
      ? matchedZone.id
      : order.deliveryFeeCents > 0
        ? 'custom'
        : '';
  const customFeeText =
    !isPickup && selectedZoneId === 'custom' ? formatCentsToInput(order.deliveryFeeCents) : '';

  return {
    channel: order.channel ?? 'loja',
    fulfillmentType: order.fulfillmentType,
    items: order.items.map((item) => ({ ...item })),
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    address: {
      street: order.address.street,
      number: order.address.number,
      neighborhood: order.address.neighborhood,
      complement: order.address.complement,
      cep: order.address.cep ?? '',
      city: order.address.city ?? DEFAULT_CITY,
      state: order.address.state ?? DEFAULT_STATE,
    },
    selectedZoneId,
    customFeeText,
    paymentMethod: order.paymentMethod,
    changeForText:
      order.paymentMethod === 'dinheiro' && order.changeForCents !== null
        ? formatCentsToInput(order.changeForCents)
        : '',
    discountText:
      (order.discountCents ?? 0) > 0 ? formatCentsToInput(order.discountCents ?? 0) : '',
    appNetProfitText:
      typeof order.appNetProfitCents === 'number' && order.appNetProfitCents > 0
        ? formatCentsToInput(order.appNetProfitCents)
        : '',
    notes: order.notes,
  };
}

/** Abre uma aba de edição para um pedido existente (ou foca a aba se já estiver aberta). */
export function appendOrderEditTab(
  state: OrderTabsState,
  order: Order,
  zones: DeliveryZone[],
): OrderTabsState {
  const existing = state.tabs.find((tab) => tab.editingOrder?.id === order.id);
  if (existing) {
    return { ...state, activeTabId: existing.id };
  }
  const id = `edit-${order.id}`;
  const tab: OrderDraftTab = {
    id,
    fallbackLabel: `#${order.orderNumber}`,
    draft: orderToDraft(order, zones),
    editingOrder: {
      id: order.id,
      orderNumber: order.orderNumber,
      operationDate: order.operationDate,
      ownerId: order.ownerId,
      createdAt: order.createdAt,
    },
  };
  return {
    tabs: [...state.tabs, tab],
    activeTabId: tab.id,
    nextSequence: getNextOrderTabSequence(state),
  };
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
        ...(t.editingOrder && typeof t.editingOrder.id === 'string' ? { editingOrder: t.editingOrder } : {}),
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
