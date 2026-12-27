import type { FulfillmentType, Order, OrderChannel, OrderInput, OrderItem, OrderStatus, SettledPaymentMethod } from '@/src/types/order';
import { generateOrderNumber, getLocalDateIso } from './date';
import { buildOrderTotals } from './orderMath';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

/** Normaliza o canal de origem do pedido para 'loja', '99' ou 'ifood'. */
function normalizeOrderChannel(value: unknown): OrderChannel {
  if (value === '99' || value === 'ifood') return value;
  return 'loja';
}

/**
 * Converte um documento bruto do Firestore em um objeto Order tipado.
 */
export function mapFirestoreDocToOrder(
  id: string,
  data: Record<string, unknown>,
  fallbackDate: string,
  toIso: (value: unknown) => string,
): Order {
  const fulfillmentType: FulfillmentType = data.fulfillmentType === 'retirada' ? 'retirada' : 'delivery';
  return {
    id,
    orderNumber: String(data.orderNumber ?? ''),
    operationDate: String(data.operationDate ?? fallbackDate),
    status: data.status as OrderStatus,
    channel: normalizeOrderChannel(data.channel),
    fulfillmentType,
    items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
    customerName: String(data.customerName ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    address: data.address as Order['address'],
    subtotalCents: Number(data.subtotalCents ?? 0),
    deliveryFeeCents: Number(data.deliveryFeeCents ?? 0),
    discountCents: typeof data.discountCents === 'number' ? data.discountCents : 0,
    ...(typeof data.appNetProfitCents === 'number' ? { appNetProfitCents: data.appNetProfitCents } : {}),
    totalCents: Number(data.totalCents ?? 0),
    paymentMethod: data.paymentMethod as Order['paymentMethod'],
    ...(typeof data.creditPaid === 'boolean' ? { creditPaid: data.creditPaid } : {}),
    creditPaidAt: data.creditPaidAt ? toIso(data.creditPaidAt) : null,
    creditSettledMethod:
      data.creditSettledMethod === 'pix' ||
      data.creditSettledMethod === 'dinheiro' ||
      data.creditSettledMethod === 'cartao_credito' ||
      data.creditSettledMethod === 'cartao_debito'
        ? (data.creditSettledMethod as SettledPaymentMethod)
        : null,
    changeForCents: typeof data.changeForCents === 'number' ? data.changeForCents : null,
    changeDueCents: Number(data.changeDueCents ?? 0),
    notes: String(data.notes ?? ''),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/**
 * Sanitiza entrada e monta o payload de pedido com snapshot de preços em centavos.
 */
export function buildOrderPayload(ownerId: string, input: OrderInput, now: Date = new Date()) {
  const fulfillmentType: FulfillmentType = input.fulfillmentType === 'retirada' ? 'retirada' : 'delivery';
  const cleanItems: OrderItem[] = input.items.map((item) => {
    const unitPriceCents = Math.max(0, Math.trunc(item.unitPriceCents));
    return {
      productId: sanitizeText(item.productId, 128),
      productName: sanitizeText(item.productName, VALIDATION_LIMITS.productNameMax),
      unitPriceCents,
      isGift: Boolean(item.isGift || unitPriceCents === 0),
      quantity: Math.trunc(item.quantity),
      notes: sanitizeText(item.notes, VALIDATION_LIMITS.itemNotesMax),
    };
  });
  const changeForCents =
    input.paymentMethod === 'dinheiro' && input.changeForCents !== null
      ? Math.trunc(input.changeForCents)
      : null;
  const effectiveFee = fulfillmentType === 'retirada' ? 0 : input.deliveryFeeCents;
  const totals = buildOrderTotals(cleanItems, effectiveFee, input.paymentMethod, changeForCents, input.discountCents ?? 0);
  const channel = normalizeOrderChannel(input.channel);
  const hasAppProfit =
    (channel === '99' || channel === 'ifood') &&
    typeof input.appNetProfitCents === 'number' &&
    Number.isFinite(input.appNetProfitCents) &&
    input.appNetProfitCents >= 0;
  const appNetProfitCents = hasAppProfit ? Math.min(10_000_000, Math.trunc(input.appNetProfitCents!)) : undefined;
  const isCredit = input.paymentMethod === 'a_prazo';
  return {
    orderNumber: generateOrderNumber(now),
    operationDate: getLocalDateIso(now),
    status: 'em_preparo' as OrderStatus,
    channel,
    fulfillmentType,
    items: cleanItems,
    customerName: sanitizeText(input.customerName, VALIDATION_LIMITS.customerNameMax),
    customerPhone: sanitizeText(input.customerPhone, VALIDATION_LIMITS.customerPhoneMax),
    address: fulfillmentType === 'retirada'
      ? { street: '', number: '', neighborhood: '', complement: '' }
      : {
          street: sanitizeText(input.address.street, VALIDATION_LIMITS.streetMax),
          number: sanitizeText(input.address.number, VALIDATION_LIMITS.numberMax),
          neighborhood: sanitizeText(input.address.neighborhood, VALIDATION_LIMITS.neighborhoodMax),
          complement: sanitizeText(input.address.complement, VALIDATION_LIMITS.complementMax),
          ...(input.address.cep ? { cep: sanitizeText(input.address.cep, 9) } : {}),
          ...(input.address.city ? { city: sanitizeText(input.address.city, 80) } : {}),
          ...(input.address.state ? { state: sanitizeText(input.address.state, 2).toUpperCase() } : {}),
        },
    ...totals,
    ...(appNetProfitCents !== undefined ? { appNetProfitCents } : {}),
    paymentMethod: input.paymentMethod,
    ...(isCredit ? { creditPaid: false, creditPaidAt: null, creditSettledMethod: null } : {}),
    changeForCents,
    notes: sanitizeText(input.notes, VALIDATION_LIMITS.notesMax),
    ownerId,
  };
}
