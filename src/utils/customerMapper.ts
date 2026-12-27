import type { CustomerLookupResult, CustomerRecord } from '@/src/types/customer';
import type { Order, OrderAddress, OrderInput } from '@/src/types/order';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

/** Sanitiza e trunca endereço do cliente conforme os limites do schema Firestore. */
export function sanitizeCustomerAddress(address: Partial<OrderAddress> | undefined): OrderAddress {
  const clean: OrderAddress = {
    street: sanitizeText(address?.street ?? '', VALIDATION_LIMITS.streetMax),
    number: sanitizeText(address?.number ?? '', VALIDATION_LIMITS.numberMax),
    neighborhood: sanitizeText(address?.neighborhood ?? '', VALIDATION_LIMITS.neighborhoodMax),
    complement: sanitizeText(address?.complement ?? '', VALIDATION_LIMITS.complementMax),
  };
  const cep = sanitizeText(address?.cep ?? '', 9);
  const city = sanitizeText(address?.city ?? '', 80);
  const state = sanitizeText(address?.state ?? '', 2);
  if (cep) clean.cep = cep;
  if (city) clean.city = city;
  if (state) clean.state = state;
  return clean;
}

/** Converte documento bruto da coleção `customers` em `CustomerRecord` tipado. */
export function mapDocToCustomerRecord(phoneKey: string, data: Record<string, unknown>, toIso: (v: unknown) => string): CustomerRecord {
  const addr = (data.address ?? {}) as Partial<OrderAddress>;
  return {
    phoneKey: String(data.phoneKey ?? phoneKey),
    phone: String(data.phone ?? phoneKey),
    name: String(data.name ?? ''),
    address: {
      street: String(addr.street ?? ''), number: String(addr.number ?? ''),
      neighborhood: String(addr.neighborhood ?? ''), complement: String(addr.complement ?? ''),
      cep: addr.cep ? String(addr.cep) : '', city: addr.city ? String(addr.city) : '', state: addr.state ? String(addr.state) : '',
    },
    deliveryFeeCents: typeof data.deliveryFeeCents === 'number' ? data.deliveryFeeCents : 0,
    deliveryNotes: String(data.deliveryNotes ?? ''),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/** Converte `CustomerRecord` ou `Order` em `CustomerLookupResult` para preenchimento rápido. */
export function toCustomerLookupResult(source: CustomerRecord | Order): CustomerLookupResult {
  if ('phoneKey' in source) {
    return {
      customerPhone: source.phone, customerName: source.name, address: source.address,
      deliveryFeeCents: source.deliveryFeeCents, deliveryNotes: source.deliveryNotes, source: 'customer',
    };
  }
  return {
    customerPhone: source.customerPhone, customerName: source.customerName,
    address: {
      street: source.address.street ?? '', number: source.address.number ?? '',
      neighborhood: source.address.neighborhood ?? '', complement: source.address.complement ?? '',
      cep: source.address.cep ?? '', city: source.address.city ?? '', state: source.address.state ?? '',
    },
    deliveryFeeCents: source.deliveryFeeCents, deliveryNotes: '', source: 'order',
  };
}

/** Monta payload sanitizado de atualização ou criação de cliente a partir de um pedido, preservando o nome cadastrado. */
export function buildCustomerOrderUpdate(existing: Record<string, unknown>, input: OrderInput, deliveryNotes?: string) {
  const isDelivery = input.fulfillmentType === 'delivery';
  const existingName = sanitizeText(String(existing.name ?? ''), VALIDATION_LIMITS.customerNameMax);
  const cleanName = sanitizeText(input.customerName, VALIDATION_LIMITS.customerNameMax);
  const existingFee = typeof existing.deliveryFeeCents === 'number' ? existing.deliveryFeeCents : 0;
  const nextNotes = deliveryNotes !== undefined
    ? sanitizeText(deliveryNotes, VALIDATION_LIMITS.notesMax)
    : sanitizeText(String(existing.deliveryNotes ?? ''), VALIDATION_LIMITS.notesMax);
  return {
    phone: sanitizeText(input.customerPhone, VALIDATION_LIMITS.customerPhoneMax),
    name: existingName || cleanName,
    address: isDelivery ? sanitizeCustomerAddress(input.address) : sanitizeCustomerAddress(existing.address as OrderAddress),
    deliveryFeeCents: isDelivery ? Math.min(VALIDATION_LIMITS.maxPriceCents, Math.max(0, Math.trunc(input.deliveryFeeCents))) : existingFee,
    deliveryNotes: nextNotes,
  };
}
