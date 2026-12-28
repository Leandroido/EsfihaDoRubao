import type { DeliveryZone } from '@/src/types/catalog';
import type { Order, OrderDraft, OrderDraftTab, OrderTabsState } from '@/src/types/order';
import { DEFAULT_CITY, DEFAULT_STATE } from './addressUtils';
import { formatCentsToInput, formatSignedCentsToInput } from './currency';
import { EMPTY_ORDER_DRAFT } from './orderDraftHelpers';

/** Chave do localStorage onde ficam salvas as abas abertas de novos pedidos. */
export const ORDER_TABS_STORAGE_KEY = 'esfihadorubao:order-tabs';

/** Estado inicial vazio sem nenhuma aba aberta. */
export const EMPTY_ORDER_TABS_STATE: OrderTabsState = { tabs: [], activeTabId: null, nextSequence: 1 };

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
  const selectedZoneId = isPickup ? '' : matchedZone ? matchedZone.id : order.deliveryFeeCents > 0 ? 'custom' : '';
  const customFeeText = !isPickup && selectedZoneId === 'custom' ? formatCentsToInput(order.deliveryFeeCents) : '';

  const channel = order.channel ?? 'loja';
  const isApp = channel === '99' || channel === 'ifood';
  return {
    channel,
    fulfillmentType: order.fulfillmentType,
    items: (order.items ?? []).map((item) => ({ ...item, productId: item.productId ?? '', productName: item.productName ?? 'Item', notes: item.notes ?? '' })),
    customerName: order.customerName ?? '',
    customerPhone: order.customerPhone ?? '',
    address: {
      street: order.address?.street ?? '',
      number: order.address?.number ?? '',
      neighborhood: order.address?.neighborhood ?? '',
      complement: order.address?.complement ?? '',
      cep: order.address?.cep ?? '',
      city: order.address?.city ?? DEFAULT_CITY,
      state: order.address?.state ?? DEFAULT_STATE,
    },
    selectedZoneId,
    customFeeText,
    paymentMethod: isApp ? channel : order.paymentMethod,
    changeForText: !isApp && order.paymentMethod === 'dinheiro' && order.changeForCents !== null ? formatCentsToInput(order.changeForCents) : '',
    discountText: formatSignedCentsToInput(order.discountCents ?? 0),
    appNetProfitText: typeof order.appNetProfitCents === 'number' && order.appNetProfitCents >= 0 ? formatCentsToInput(order.appNetProfitCents) : '',
    appCustomerPaidText: typeof order.appCustomerPaidCents === 'number' && order.appCustomerPaidCents >= 0 ? formatCentsToInput(order.appCustomerPaidCents) : '',
    notes: order.notes ?? '',
  };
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
      .map((t) => {
        const appChannel = t.draft.channel === '99' || t.draft.channel === 'ifood' ? t.draft.channel : null;
        return {
          id: t.id, fallbackLabel: t.fallbackLabel,
          draft: {
            ...EMPTY_ORDER_DRAFT, ...t.draft,
            ...(appChannel ? { paymentMethod: appChannel, changeForText: '' } : {}),
            items: Array.isArray(t.draft.items) ? t.draft.items.map((i) => ({ ...i, productId: i.productId ?? '', productName: i.productName ?? 'Item', notes: i.notes ?? '' })) : [],
            address: { ...EMPTY_ORDER_DRAFT.address, ...(t.draft.address ?? {}) },
          },
          ...(t.editingOrder && typeof t.editingOrder.id === 'string' ? { editingOrder: t.editingOrder } : {}),
        };
      });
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
