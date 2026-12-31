import type { OrderItem, PaymentMethod } from '@/src/types/order';

/** Totais consolidados de um pedido em centavos inteiros. */
export interface OrderTotals {
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  totalCents: number;
  changeDueCents: number;
}

/** Calcula o subtotal de um único item (preço unitário em centavos × quantidade). */
export function calculateItemSubtotalCents(item: Pick<OrderItem, 'unitPriceCents' | 'quantity'>): number {
  const unit = Number.isFinite(item.unitPriceCents) ? Math.max(0, Math.trunc(item.unitPriceCents)) : 0;
  const qty = Number.isFinite(item.quantity) ? Math.max(0, Math.trunc(item.quantity)) : 0;
  return unit * qty;
}

/** Soma o subtotal de todos os itens do carrinho em centavos inteiros. */
export function calculateItemsSubtotalCents(items: readonly OrderItem[]): number {
  return items.reduce((acc, item) => acc + calculateItemSubtotalCents(item), 0);
}

const MAX_NEGATIVE_DISCOUNT_CENTS = -10_000_000;

/** Indica se o canal do pedido é um aplicativo de terceiros (99 ou iFood). */
export function isAppOrderChannel(channel: string | undefined): channel is '99' | 'ifood' {
  return channel === '99' || channel === 'ifood';
}

/** Retorna o total líquido da venda por app (valor do repasse presumido). */
export function calculateAppSaleTotalCents(appNetProfitCents: number): number {
  return Math.min(10_000_000, Math.max(0, Math.trunc(appNetProfitCents)));
}

/** Calcula a diferença ((subtotal + taxa de entrega) - repasse) para registrar no campo desconto em pedidos 99/iFood. */
export function calculateAppDiscountCents(subtotalCents: number, deliveryFeeCents: number, appNetProfitCents: number): number {
  const safeFee = Math.max(0, Math.trunc(deliveryFeeCents));
  const gross = Math.max(0, Math.trunc(subtotalCents)) + safeFee;
  return gross - calculateAppSaleTotalCents(appNetProfitCents);
}

/** Soma o subtotal com a taxa de entrega e subtrai o desconto (ou soma quando negativo em apps). */
export function calculateOrderTotalCents(
  subtotalCents: number, deliveryFeeCents: number, discountCents: number = 0, allowNegativeDiscount: boolean = false,
): number {
  const safeSubtotal = Number.isFinite(subtotalCents) ? Math.max(0, Math.trunc(subtotalCents)) : 0;
  const safeFee = Number.isFinite(deliveryFeeCents) ? Math.max(0, Math.trunc(deliveryFeeCents)) : 0;
  const gross = safeSubtotal + safeFee;
  const minDiscount = allowNegativeDiscount ? MAX_NEGATIVE_DISCOUNT_CENTS : 0;
  const safeDiscount = Number.isFinite(discountCents) ? Math.min(gross, Math.max(minDiscount, Math.trunc(discountCents))) : 0;
  return Math.max(0, gross - safeDiscount);
}

/** Calcula o troco a devolver ao cliente para pagamentos em dinheiro. */
export function calculateChangeCents(
  paymentMethod: PaymentMethod,
  totalCents: number,
  changeForCents: number | null,
): number {
  if (paymentMethod !== 'dinheiro' || changeForCents === null) return 0;
  if (!Number.isFinite(changeForCents) || !Number.isFinite(totalCents)) return 0;
  const diff = Math.trunc(changeForCents) - Math.trunc(totalCents);
  return diff > 0 ? diff : 0;
}

/** Calcula todos os valores consolidados de um pedido de uma só vez. */
export function buildOrderTotals(
  items: readonly OrderItem[],
  deliveryFeeCents: number,
  paymentMethod: PaymentMethod,
  changeForCents: number | null,
  discountCents: number = 0,
  allowNegativeDiscount: boolean = false,
  changeBaseCents?: number,
): OrderTotals {
  const subtotalCents = calculateItemsSubtotalCents(items);
  const safeFee = Number.isFinite(deliveryFeeCents) ? Math.max(0, Math.trunc(deliveryFeeCents)) : 0;
  const gross = subtotalCents + safeFee;
  const minDiscount = allowNegativeDiscount ? MAX_NEGATIVE_DISCOUNT_CENTS : 0;
  const safeDiscount = Number.isFinite(discountCents) ? Math.min(gross, Math.max(minDiscount, Math.trunc(discountCents))) : 0;
  const totalCents = calculateOrderTotalCents(subtotalCents, safeFee, safeDiscount, allowNegativeDiscount);
  const effectiveChangeBase = changeBaseCents !== undefined ? changeBaseCents : totalCents;
  const changeDueCents = calculateChangeCents(paymentMethod, effectiveChangeBase, changeForCents);
  return { subtotalCents, deliveryFeeCents: safeFee, discountCents: safeDiscount, totalCents, changeDueCents };
}
