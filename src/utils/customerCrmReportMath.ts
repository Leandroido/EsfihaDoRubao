import type { CustomerRecord } from '@/src/types/customer';
import type { Order } from '@/src/types/order';
import type { CustomerCrmReport, CustomerCrmRow } from '@/src/types/report';
import { normalizePhoneDigits } from './customerLookup';

const MS_PER_DAY = 86_400_000;
const INACTIVE_DAYS_THRESHOLD = 30;
const MIN_RECURRING_ORDERS = 2;
const MAX_TOP_CUSTOMERS = 20;

const diffDays = (fromIso: string, toIso: string): number => {
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fromIso);
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(toIso);
  if (!f || !t) return 0;
  const fromMs = Date.UTC(Number(f[1]), Number(f[2]) - 1, Number(f[3]));
  const toMs = Date.UTC(Number(t[1]), Number(t[2]) - 1, Number(t[3]));
  return Math.max(0, Math.floor((toMs - fromMs) / MS_PER_DAY));
};

/** Monta link wa.me (+55) com mensagem amigável pronta para reativação de cliente. */
export function buildReactivationWhatsAppUrl(phoneKey: string, name: string): string {
  const digits = normalizePhoneDigits(phoneKey);
  const fullDigits = digits.length >= 10 && digits.length <= 11 ? `55${digits}` : digits;
  const firstName = name.trim().split(/\s+/)[0] || 'cliente';
  const msg = `Olá, ${firstName}! Sentimos sua falta por aqui na Esfiha do Rubão. Que tal pedir suas esfihas favoritas hoje?`;
  return `https://wa.me/${fullDigits}?text=${encodeURIComponent(msg)}`;
}

interface CustomerAcc {
  phoneKey: string;
  ordersCount: number;
  totalSpentCents: number;
  lastOrderDate: string;
  latestOrderName: string;
  latestOrderPhone: string;
}

/** Agrupa pedidos válidos por phoneKey, cruza com /customers e separa VIPs e sumidos (2+ pedidos e > 30 dias). */
export function buildCustomerCrmReport(
  orders: readonly Order[],
  customers: readonly CustomerRecord[],
  todayIso: string,
): CustomerCrmReport {
  const customerMap = new Map<string, CustomerRecord>();
  for (const c of customers) {
    const key = normalizePhoneDigits(c.phoneKey || c.phone);
    if (key.length >= 8) customerMap.set(key, c);
  }

  const accMap = new Map<string, CustomerAcc>();
  for (const order of orders) {
    if (order.status === 'cancelado') continue;
    const phoneKey = normalizePhoneDigits(order.customerPhone);
    if (phoneKey.length < 8) continue;
    const spent = Math.max(0, Math.trunc(order.totalCents));
    const prev = accMap.get(phoneKey);
    if (!prev) {
      accMap.set(phoneKey, { phoneKey, ordersCount: 1, totalSpentCents: spent, lastOrderDate: order.operationDate, latestOrderName: order.customerName, latestOrderPhone: order.customerPhone });
      continue;
    }
    prev.ordersCount += 1;
    prev.totalSpentCents += spent;
    if (order.operationDate >= prev.lastOrderDate) {
      prev.lastOrderDate = order.operationDate;
      if (order.customerName.trim()) prev.latestOrderName = order.customerName;
      if (order.customerPhone.trim()) prev.latestOrderPhone = order.customerPhone;
    }
  }

  const rows: CustomerCrmRow[] = [...accMap.values()].map((acc) => {
    const reg = customerMap.get(acc.phoneKey);
    const name = reg?.name.trim() || acc.latestOrderName.trim() || 'Cliente';
    const phone = reg?.phone.trim() || acc.latestOrderPhone.trim() || acc.phoneKey;
    return {
      phoneKey: acc.phoneKey, name, phone, ordersCount: acc.ordersCount, totalSpentCents: acc.totalSpentCents,
      lastOrderDate: acc.lastOrderDate, daysSinceLastOrder: diffDays(acc.lastOrderDate, todayIso),
      whatsappUrl: buildReactivationWhatsAppUrl(acc.phoneKey, name),
    };
  });

  const topCustomers = [...rows]
    .sort((a, b) => b.totalSpentCents - a.totalSpentCents || b.ordersCount - a.ordersCount || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, MAX_TOP_CUSTOMERS);
  const inactiveCustomers = rows
    .filter((row) => row.ordersCount >= MIN_RECURRING_ORDERS && row.daysSinceLastOrder > INACTIVE_DAYS_THRESHOLD)
    .sort((a, b) => b.daysSinceLastOrder - a.daysSinceLastOrder || b.ordersCount - a.ordersCount || b.totalSpentCents - a.totalSpentCents);

  return { totalTrackedCustomers: rows.length, topCustomers, inactiveCustomers };
}
