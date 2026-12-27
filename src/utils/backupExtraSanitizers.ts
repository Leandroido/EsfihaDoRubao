import { int, str, validDate, validId } from './backupOrderSanitizer';

const EXPENSE_ROLES = ['motoboy', 'atendente', 'ajudante', 'outros'];
const PHONE_KEY_REGEX = /^[0-9]{8,15}$/;

/** Sanitiza registro de cliente conforme whitelist de firestore.rules. */
export function sanitizeCustomerRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  const rawKey = typeof r.phoneKey === 'string' && r.phoneKey.trim()
    ? r.phoneKey.replace(/\D/g, '')
    : (typeof r.id === 'string' ? r.id.replace(/\D/g, '') : '');
  if (!PHONE_KEY_REGEX.test(rawKey)) return null;
  const phone = str(r.phone, 30) || rawKey;
  if (phone.length < 8) return null;
  const rawAddr = (r.address && typeof r.address === 'object' ? r.address : {}) as Record<string, unknown>;
  const address: Record<string, unknown> = {
    street: str(rawAddr.street, 120),
    number: str(rawAddr.number, 20),
    neighborhood: str(rawAddr.neighborhood, 80),
    complement: str(rawAddr.complement, 120),
    ...(typeof rawAddr.cep === 'string' && rawAddr.cep.trim() ? { cep: str(rawAddr.cep, 9) } : {}),
    ...(typeof rawAddr.city === 'string' && rawAddr.city.trim() ? { city: str(rawAddr.city, 80) } : {}),
    ...(typeof rawAddr.state === 'string' && rawAddr.state.trim() ? { state: str(rawAddr.state, 2) } : {}),
  };
  return {
    phoneKey: rawKey,
    phone,
    name: str(r.name, 80),
    address,
    deliveryFeeCents: int(r.deliveryFeeCents),
    deliveryNotes: str(r.deliveryNotes, 300),
    ownerId,
  };
}

/** Sanitiza cadastro de tipo de gasto conforme whitelist de firestore.rules. */
export function sanitizeExpenseTypeRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  const name = str(r.name, 80);
  if (name.length < 2) return null;
  const role = typeof r.role === 'string' && EXPENSE_ROLES.includes(r.role) ? r.role : 'outros';
  return {
    name,
    role,
    defaultAmountCents: int(r.defaultAmountCents),
    active: Boolean(r.active ?? true),
    ownerId,
  };
}

/** Sanitiza lançamento diário de gasto conforme whitelist de firestore.rules. */
export function sanitizeDailyExpenseRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  if (!validId(r.expenseTypeId)) return null;
  const expenseName = str(r.expenseName, 80);
  const amountCents = int(r.amountCents, 0, 1_000_000);
  if (expenseName.length < 2 || amountCents < 0) return null;
  const expenseRole = typeof r.expenseRole === 'string' && EXPENSE_ROLES.includes(r.expenseRole) ? r.expenseRole : 'outros';
  return {
    operationDate: validDate(r.operationDate),
    expenseTypeId: String(r.expenseTypeId),
    expenseName,
    expenseRole,
    amountCents,
    notes: str(r.notes, 200),
    ownerId,
  };
}
