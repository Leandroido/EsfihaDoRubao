import type { Order } from '@/src/types/order';

/** Extrai apenas os dígitos numéricos de um telefone. */
export function normalizePhoneDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Busca o pedido mais recente de um cliente comparando os dígitos do telefone.
 * Requer ao menos 8 dígitos para evitar correspondências acidentais.
 */
export function findLatestCustomerOrderByPhone(orders: readonly Order[], rawPhone: string): Order | null {
  const target = normalizePhoneDigits(rawPhone);
  if (target.length < 8) return null;

  let best: Order | null = null;
  for (const order of orders) {
    const orderDigits = normalizePhoneDigits(order.customerPhone);
    if (!orderDigits || orderDigits.length < 8) continue;
    const matches =
      orderDigits === target ||
      (orderDigits.length >= 8 && target.length >= 8 && (orderDigits.endsWith(target) || target.endsWith(orderDigits)));
    if (!matches) continue;
    if (!best || order.createdAt.localeCompare(best.createdAt) > 0) {
      best = order;
    }
  }
  return best;
}
