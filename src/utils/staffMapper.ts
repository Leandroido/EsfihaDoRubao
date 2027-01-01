import type {
  DailyStaffEntry,
  DailyStaffInput,
  StaffMember,
  StaffMemberInput,
} from '@/src/types/staff';
import { normalizeStaffRole } from './staffMath';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

/** Monta payload sanitizado de StaffMember para criação/atualização no Firestore. */
export function buildStaffMemberPayload(input: StaffMemberInput) {
  return {
    name: sanitizeText(input.name, VALIDATION_LIMITS.ingredientNameMax),
    role: normalizeStaffRole(input.role),
    defaultDailyRateCents: Math.max(0, Math.trunc(input.defaultDailyRateCents)),
    active: Boolean(input.active),
  };
}

/** Converte documento do Firestore em StaffMember tipado. */
export function mapFirestoreDocToStaffMember(
  id: string,
  data: Record<string, unknown>,
  timestampToIso: (value: unknown) => string,
): StaffMember {
  return {
    id,
    name: String(data.name ?? ''),
    role: normalizeStaffRole(data.role),
    defaultDailyRateCents:
      typeof data.defaultDailyRateCents === 'number' ? Math.trunc(data.defaultDailyRateCents) : 0,
    active: Boolean(data.active),
    ownerId: String(data.ownerId ?? ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

/** Monta payload sanitizado de DailyStaffEntry para criação/atualização no Firestore. */
export function buildDailyStaffPayload(input: DailyStaffInput) {
  return {
    operationDate: input.operationDate.trim().slice(0, 10),
    staffMemberId: input.staffMemberId.trim().slice(0, 128),
    staffName: sanitizeText(input.staffName, VALIDATION_LIMITS.ingredientNameMax),
    staffRole: normalizeStaffRole(input.staffRole),
    dailyRateCents: Math.max(0, Math.trunc(input.dailyRateCents)),
    notes: sanitizeText(input.notes, 200),
    active: input.active !== false,
  };
}

/** Converte documento do Firestore em DailyStaffEntry tipado. */
export function mapFirestoreDocToDailyStaff(
  id: string,
  data: Record<string, unknown>,
  timestampToIso: (value: unknown) => string,
): DailyStaffEntry {
  return {
    id,
    operationDate: String(data.operationDate ?? ''),
    staffMemberId: String(data.staffMemberId ?? ''),
    staffName: String(data.staffName ?? ''),
    staffRole: normalizeStaffRole(data.staffRole),
    dailyRateCents: typeof data.dailyRateCents === 'number' ? Math.trunc(data.dailyRateCents) : 0,
    notes: String(data.notes ?? ''),
    active: data.active !== false,
    ownerId: String(data.ownerId ?? ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}
