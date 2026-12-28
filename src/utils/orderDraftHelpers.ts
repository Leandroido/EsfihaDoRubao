import type { Product } from '@/src/types/catalog';
import type { OrderDraft, OrderItem } from '@/src/types/order';
import { DEFAULT_CITY, DEFAULT_STATE } from './addressUtils';

/** Estado inicial vazio do rascunho de pedido. */
export const EMPTY_ORDER_DRAFT: OrderDraft = {
  channel: 'loja',
  fulfillmentType: 'delivery',
  items: [],
  customerName: '',
  customerPhone: '',
  address: { street: '', number: '', neighborhood: '', complement: '', cep: '', city: DEFAULT_CITY, state: DEFAULT_STATE },
  selectedZoneId: '',
  customFeeText: '',
  paymentMethod: 'pix',
  changeForText: '',
  discountText: '',
  appNetProfitText: '',
  appCustomerPaidText: '',
  notes: '',
  customerDeliveryNotes: '',
};

/** Incrementa ou adiciona produto como snapshot no rascunho do pedido. */
export function addProductToItems(items: OrderItem[], product: Product): OrderItem[] {
  const existing = items.find((item) => item.productId === product.id);
  if (existing) {
    return items.map((item) => (item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item));
  }
  return [
    ...items,
    {
      productId: product.id,
      productName: product.name,
      unitPriceCents: product.priceCents,
      originalUnitPriceCents: product.priceCents,
      isGift: product.priceCents === 0,
      quantity: 1,
      notes: '',
    },
  ];
}

/** Decrementa a quantidade do produto e remove o item se chegar a zero. */
export function decrementProductInItems(items: OrderItem[], productId: string): OrderItem[] {
  return items
    .map((item) => (item.productId === productId ? { ...item, quantity: item.quantity - 1 } : item))
    .filter((item) => item.quantity > 0);
}

/** Define diretamente a quantidade de um item; remove se for menor ou igual a zero. */
export function setProductQuantityInItems(items: OrderItem[], productId: string, quantity: number): OrderItem[] {
  const safeQty = Math.min(999, Math.trunc(quantity));
  if (safeQty <= 0) return items.filter((item) => item.productId !== productId);
  return items.map((item) => (item.productId === productId ? { ...item, quantity: safeQty } : item));
}

/** Atualiza o valor unitário (aceitando 0 para brinde) de um item do carrinho. */
export function updateItemUnitPriceInItems(items: OrderItem[], productId: string, unitPriceCents: number): OrderItem[] {
  const safeCents = Math.min(1_000_000, Math.max(0, Math.trunc(unitPriceCents)));
  return items.map((item) =>
    item.productId === productId
      ? {
          ...item,
          originalUnitPriceCents: item.originalUnitPriceCents ?? item.unitPriceCents,
          unitPriceCents: safeCents,
          isGift: safeCents === 0,
        }
      : item,
  );
}

/** Alterna um item como brinde (R$ 0,00) ou restaura o preço unitário original. */
export function toggleItemGiftInItems(items: OrderItem[], productId: string, fallbackPriceCents?: number): OrderItem[] {
  return items.map((item) => {
    if (item.productId !== productId) return item;
    const currentlyGift = Boolean(item.isGift || item.unitPriceCents === 0);
    if (currentlyGift) {
      const restored = item.originalUnitPriceCents && item.originalUnitPriceCents > 0
        ? item.originalUnitPriceCents
        : (fallbackPriceCents ?? 0);
      return { ...item, unitPriceCents: restored, isGift: restored === 0 };
    }
    return {
      ...item,
      originalUnitPriceCents: item.originalUnitPriceCents ?? item.unitPriceCents,
      unitPriceCents: 0,
      isGift: true,
    };
  });
}

/** Atualiza a observação de um item específico do carrinho. */
export function updateItemNoteInItems(items: OrderItem[], productId: string, notes: string): OrderItem[] {
  return items.map((item) => (item.productId === productId ? { ...item, notes } : item));
}
