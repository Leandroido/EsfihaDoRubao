import type { DailyExpense, DailyExpenseInput, ExpenseRole, ExpenseType, ExpenseTypeInput } from '@/src/types/expense';
import { EXPENSE_ROLE_ORDER } from './expenseMath';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

function normalizeExpenseRole(value: unknown): ExpenseRole {
  return typeof value === 'string' && (EXPENSE_ROLE_ORDER as readonly string[]).includes(value)
    ? (value as ExpenseRole)
    : 'outros';
}

/** Monta payload sanitizado de ExpenseType para criação/atualização no Firestore. */
export function buildExpenseTypePayload(input: ExpenseTypeInput) {
  return {
    name: sanitizeText(input.name, VALIDATION_LIMITS.ingredientNameMax),
    role: normalizeExpenseRole(input.role),
    defaultAmountCents: Math.max(0, Math.trunc(input.defaultAmountCents)),
    active: Boolean(input.active),
  };
}

/** Converte documento do Firestore em ExpenseType tipado. */
export function mapFirestoreDocToExpenseType(
  id: string,
  data: Record<string, unknown>,
  timestampToIso: (value: unknown) => string,
): ExpenseType {
  return {
    id,
    name: String(data.name ?? ''),
    role: normalizeExpenseRole(data.role),
    defaultAmountCents: typeof data.defaultAmountCents === 'number' ? Math.trunc(data.defaultAmountCents) : 0,
    active: Boolean(data.active),
    ownerId: String(data.ownerId ?? ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

/** Monta payload sanitizado de DailyExpense para criação/atualização no Firestore. */
export function buildDailyExpensePayload(input: DailyExpenseInput) {
  return {
    operationDate: input.operationDate.trim().slice(0, 10),
    expenseTypeId: input.expenseTypeId.trim().slice(0, 128),
    expenseName: sanitizeText(input.expenseName, VALIDATION_LIMITS.ingredientNameMax),
    expenseRole: normalizeExpenseRole(input.expenseRole),
    amountCents: Math.max(1, Math.trunc(input.amountCents)),
    notes: sanitizeText(input.notes, 200),
  };
}

/** Converte documento do Firestore em DailyExpense tipado. */
export function mapFirestoreDocToDailyExpense(
  id: string,
  data: Record<string, unknown>,
  timestampToIso: (value: unknown) => string,
): DailyExpense {
  return {
    id,
    operationDate: String(data.operationDate ?? ''),
    expenseTypeId: String(data.expenseTypeId ?? ''),
    expenseName: String(data.expenseName ?? ''),
    expenseRole: normalizeExpenseRole(data.expenseRole),
    amountCents: typeof data.amountCents === 'number' ? Math.trunc(data.amountCents) : 0,
    notes: String(data.notes ?? ''),
    ownerId: String(data.ownerId ?? ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}
