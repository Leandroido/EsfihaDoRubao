import type { FulfillmentType, Order, OrderChannel, OrderInput, OrderItem, OrderStatus, SettledPaymentMethod } from '@/src/types/order';
import { generateOrderNumber, getLocalDateIso } from './date';
import { buildOrderTotals, calculateAppDiscountCents, calculateItemsSubtotalCents, isAppOrderChannel } from './orderMath';
import { extractOrderPackagingFields, sanitizeOrderPackagingInput } from './orderPackagingMapper';
import { isValidOperationDateIso } from './storeSettingsMapper';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

const SETTLED_METHODS: readonly SettledPaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito'];
const normalizeChannel = (v: unknown): OrderChannel => (v === '99' || v === 'ifood' ? v : 'loja');

function sanitizeAddress(address?: Partial<OrderInput['address']>): Order['address'] {
  const cep = sanitizeText(address?.cep ?? '', 9);
  const city = sanitizeText(address?.city ?? '', 80);
  const state = sanitizeText(address?.state ?? '', 2).toUpperCase();
  return {
    street: sanitizeText(address?.street ?? '', VALIDATION_LIMITS.streetMax),
    number: sanitizeText(address?.number ?? '', VALIDATION_LIMITS.numberMax),
    neighborhood: sanitizeText(address?.neighborhood ?? '', VALIDATION_LIMITS.neighborhoodMax),
    complement: sanitizeText(address?.complement ?? '', VALIDATION_LIMITS.complementMax),
    ...(cep ? { cep } : {}), ...(city ? { city } : {}), ...(state ? { state } : {}),
  };
}

function normalizeOrderItems(raw: unknown): OrderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object')).map((i) => ({
    productId: sanitizeText(String(i.productId ?? ''), 128),
    productName: sanitizeText(String(i.productName ?? 'Item'), VALIDATION_LIMITS.productNameMax) || 'Item',
    unitPriceCents: typeof i.unitPriceCents === 'number' && Number.isFinite(i.unitPriceCents) ? Math.min(VALIDATION_LIMITS.maxPriceCents, Math.max(0, Math.trunc(i.unitPriceCents))) : 0,
    ...(typeof i.originalUnitPriceCents === 'number' ? { originalUnitPriceCents: i.originalUnitPriceCents } : {}),
    ...(typeof i.isGift === 'boolean' ? { isGift: i.isGift } : {}),
    quantity: typeof i.quantity === 'number' && Number.isFinite(i.quantity) && i.quantity > 0 ? Math.min(999, Math.trunc(i.quantity)) : 1,
    notes: sanitizeText(String(i.notes ?? ''), VALIDATION_LIMITS.itemNotesMax),
  }));
}

/** Converte um documento bruto do Firestore em um objeto Order tipado. */
export function mapFirestoreDocToOrder(id: string, data: Record<string, unknown>, fallbackDate: string, toIso: (value: unknown) => string): Order {
  const settled = SETTLED_METHODS.includes(data.creditSettledMethod as SettledPaymentMethod) ? (data.creditSettledMethod as SettledPaymentMethod) : null;
  return {
    id, orderNumber: String(data.orderNumber ?? ''), operationDate: String(data.operationDate ?? fallbackDate),
    status: data.status as OrderStatus, channel: normalizeChannel(data.channel),
    fulfillmentType: data.fulfillmentType === 'retirada' ? 'retirada' : 'delivery',
    items: normalizeOrderItems(data.items),
    customerName: String(data.customerName ?? ''), customerPhone: String(data.customerPhone ?? ''),
    address: sanitizeAddress((data.address ?? {}) as Partial<Order['address']>),
    subtotalCents: Number(data.subtotalCents ?? 0), deliveryFeeCents: Number(data.deliveryFeeCents ?? 0),
    discountCents: typeof data.discountCents === 'number' ? data.discountCents : 0,
    ...(typeof data.appNetProfitCents === 'number' ? { appNetProfitCents: data.appNetProfitCents } : {}),
    ...(typeof data.appCustomerPaidCents === 'number' ? { appCustomerPaidCents: data.appCustomerPaidCents } : {}),
    totalCents: Number(data.totalCents ?? 0), paymentMethod: data.paymentMethod as Order['paymentMethod'],
    ...(typeof data.creditPaid === 'boolean' ? { creditPaid: data.creditPaid } : {}),
    creditPaidAt: data.creditPaidAt ? toIso(data.creditPaidAt) : null, creditSettledMethod: settled,
    changeForCents: typeof data.changeForCents === 'number' ? data.changeForCents : null,
    changeDueCents: Number(data.changeDueCents ?? 0), notes: String(data.notes ?? ''),
    ...(typeof data.motoboyExpenseTypeId === 'string' || data.motoboyExpenseTypeId === null ? { motoboyExpenseTypeId: data.motoboyExpenseTypeId } : {}),
    ...(typeof data.motoboyName === 'string' || data.motoboyName === null ? { motoboyName: data.motoboyName } : {}),
    ...(typeof data.estimatedTotalMinutes === 'number' && Number.isFinite(data.estimatedTotalMinutes) ? { estimatedTotalMinutes: data.estimatedTotalMinutes } : {}),
    ...(data.readyAt ? { readyAt: typeof data.readyAt === 'number' ? data.readyAt : toIso(data.readyAt) } : {}), ...(data.dispatchedAt ? { dispatchedAt: typeof data.dispatchedAt === 'number' ? data.dispatchedAt : toIso(data.dispatchedAt) } : {}),
    ...(data.deliveredAt ? { deliveredAt: typeof data.deliveredAt === 'number' ? data.deliveredAt : toIso(data.deliveredAt) } : {}), ...extractOrderPackagingFields(data),
    ownerId: String(data.ownerId ?? ''), completedAt: data.completedAt ? toIso(data.completedAt) : null, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt),
  };
}

/** Sanitiza entrada e monta o payload de pedido com snapshot de preços em centavos. */
export function buildOrderPayload(ownerId: string, input: OrderInput, now: Date = new Date()) {
  const fulfillmentType: FulfillmentType = input.fulfillmentType === 'retirada' ? 'retirada' : 'delivery';
  const cleanItems: OrderItem[] = input.items.slice(0, VALIDATION_LIMITS.maxItemsPerOrder).map((item) => {
    const unitPriceCents = Math.min(VALIDATION_LIMITS.maxPriceCents, Math.max(0, Math.trunc(Number.isFinite(item.unitPriceCents) ? item.unitPriceCents : 0)));
    const quantity = Math.min(999, Math.max(1, Math.trunc(Number.isFinite(item.quantity) ? item.quantity : 1)));
    return {
      productId: sanitizeText(item.productId ?? '', 128), productName: sanitizeText(item.productName ?? '', VALIDATION_LIMITS.productNameMax) || 'Item',
      unitPriceCents, isGift: Boolean(item.isGift || unitPriceCents === 0), quantity, notes: sanitizeText(item.notes ?? '', VALIDATION_LIMITS.itemNotesMax),
    };
  });
  const channel = normalizeChannel(input.channel);
  const isAppChannel = isAppOrderChannel(channel);
  const isAppCash = isAppChannel && input.paymentMethod === 'dinheiro';
  const paymentMethod = isAppChannel ? (isAppCash ? 'dinheiro' : channel) : input.paymentMethod;
  const changeForCents = paymentMethod === 'dinheiro' && input.changeForCents !== null ? Math.trunc(input.changeForCents) : null;
  const feeCents = fulfillmentType === 'retirada' ? 0 : input.deliveryFeeCents;
  const hasAppProfit = isAppChannel && typeof input.appNetProfitCents === 'number' && Number.isFinite(input.appNetProfitCents) && input.appNetProfitCents >= 0;
  const appNetProfitCents = hasAppProfit ? Math.min(10_000_000, Math.trunc(input.appNetProfitCents!)) : undefined;
  const hasCustomerPaid = isAppChannel && typeof input.appCustomerPaidCents === 'number' && Number.isFinite(input.appCustomerPaidCents) && input.appCustomerPaidCents >= 0;
  const appCustomerPaidCents = hasCustomerPaid ? Math.min(10_000_000, Math.trunc(input.appCustomerPaidCents!)) : undefined;
  const effectiveDiscountCents = appNetProfitCents !== undefined ? calculateAppDiscountCents(calculateItemsSubtotalCents(cleanItems), feeCents, appNetProfitCents) : (input.discountCents ?? 0);
  const totals = buildOrderTotals(cleanItems, feeCents, paymentMethod, changeForCents, effectiveDiscountCents, isAppChannel, isAppCash ? (appCustomerPaidCents ?? 0) : undefined);
  const eta = typeof input.estimatedTotalMinutes === 'number' && Number.isFinite(input.estimatedTotalMinutes) && input.estimatedTotalMinutes >= 0 ? Math.min(600, Math.round(input.estimatedTotalMinutes)) : undefined;
  return {
    orderNumber: generateOrderNumber(now), operationDate: isValidOperationDateIso(input.operationDate) ? input.operationDate.trim() : getLocalDateIso(now), status: 'em_preparo' as OrderStatus,
    channel, fulfillmentType, items: cleanItems,
    customerName: sanitizeText(input.customerName, VALIDATION_LIMITS.customerNameMax), customerPhone: sanitizeText(input.customerPhone, VALIDATION_LIMITS.customerPhoneMax),
    address: fulfillmentType === 'retirada' ? { street: '', number: '', neighborhood: '', complement: '' } : sanitizeAddress(input.address), ...totals,
    ...(appNetProfitCents !== undefined ? { appNetProfitCents } : {}), ...(appCustomerPaidCents !== undefined ? { appCustomerPaidCents } : {}),
    paymentMethod, ...(paymentMethod === 'a_prazo' ? { creditPaid: false, creditPaidAt: null, creditSettledMethod: null } : {}),
    ...(eta !== undefined ? { estimatedTotalMinutes: eta } : {}), changeForCents, notes: sanitizeText(input.notes, VALIDATION_LIMITS.notesMax), ...sanitizeOrderPackagingInput(input), ownerId,
  };
}
