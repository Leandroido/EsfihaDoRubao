import { int, str, validDate, validId } from './backupOrderSanitizer';
import { normalizeStaffRole } from './staffMath';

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

/** Sanitiza cadastro de membro da equipe (aceita também campos legados de expenseTypes). */
export function sanitizeStaffMemberRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  const name = str(r.name, 80);
  if (name.length < 2) return null;
  const rawRate = r.defaultDailyRateCents !== undefined ? r.defaultDailyRateCents : r.defaultAmountCents;
  return {
    name,
    role: normalizeStaffRole(r.role),
    defaultDailyRateCents: int(rawRate),
    active: Boolean(r.active ?? true),
    ownerId,
  };
}

/** Sanitiza lançamento diário de equipe (aceita também campos legados de dailyExpenses). */
export function sanitizeDailyStaffRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  const rawMemberId = r.staffMemberId !== undefined ? r.staffMemberId : r.expenseTypeId;
  if (!validId(rawMemberId)) return null;
  const staffName = str(r.staffName !== undefined ? r.staffName : r.expenseName, 80);
  const rawRate = r.dailyRateCents !== undefined ? r.dailyRateCents : r.amountCents;
  const dailyRateCents = int(rawRate, 0, 1_000_000);
  if (staffName.length < 2 || dailyRateCents < 0) return null;
  const rawRole = r.staffRole !== undefined ? r.staffRole : r.expenseRole;
  return {
    operationDate: validDate(r.operationDate),
    staffMemberId: String(rawMemberId),
    staffName,
    staffRole: normalizeStaffRole(rawRole),
    dailyRateCents,
    notes: str(r.notes, 200),
    ownerId,
  };
}

const VALID_PACKAGING_CATEGORIES = ['esfiha_salgada', 'esfiha_doce', 'bebida', 'combo', 'outros'];

/** Sanitiza regra de embalagem conforme whitelist de firestore.rules. */
export function sanitizePackagingRuleRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  const name = str(r.name, 80);
  const category = typeof r.category === 'string' && VALID_PACKAGING_CATEGORIES.includes(r.category) ? r.category : null;
  if (name.length < 2 || !category) return null;
  const maxUnits = int(r.maxUnits, 1, 10_000);
  const unitCostCents = int(r.unitCostCents, 0, 1_000_000);
  const ingredientId = validId(r.ingredientId) ? String(r.ingredientId) : null;
  return { category, name, maxUnits, unitCostCents, ingredientId, active: Boolean(r.active ?? true), ownerId };
}

