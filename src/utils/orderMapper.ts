import type { FulfillmentType, Order, OrderInput, OrderItem, OrderStatus } from '@/src/types/order';
import { generateOrderNumber, getLocalDateIso } from './date';
import { buildOrderTotals } from './orderMath';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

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
    fulfillmentType,
    items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
    customerName: String(data.customerName ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    address: data.address as Order['address'],
    subtotalCents: Number(data.subtotalCents ?? 0),
    deliveryFeeCents: Number(data.deliveryFeeCents ?? 0),
    discountCents: typeof data.discountCents === 'number' ? data.discountCents : 0,
    totalCents: Number(data.totalCents ?? 0),
    paymentMethod: data.paymentMethod as Order['paymentMethod'],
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
  return {
    orderNumber: generateOrderNumber(now),
    operationDate: getLocalDateIso(now),
    status: 'em_preparo' as OrderStatus,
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
    paymentMethod: input.paymentMethod,
    changeForCents,
    notes: sanitizeText(input.notes, VALIDATION_LIMITS.notesMax),
    ownerId,
  };
}
