import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type NumericKey =
  | 'basePrepMinutes' | 'kitchenCapacityPerMin' | 'defaultDeliveryMinutes' | 'queueResetGapMinutes'
  | 'esfihasPerTray' | 'ovenTrayCapacity' | 'trayPrepMinutes' | 'prepStaffCount'
  | 'ovenBakeMinutes' | 'packagingMinutes';
type NumKind = 'posNum' | 'posInt' | 'nonNegInt';

const NUMERIC_FIELDS: ReadonlyArray<readonly [NumericKey, NumKind, number]> = [
  ['basePrepMinutes', 'nonNegInt', 180],
  ['kitchenCapacityPerMin', 'posNum', 100],
  ['defaultDeliveryMinutes', 'posInt', 240],
  ['queueResetGapMinutes', 'posInt', 240],
  ['esfihasPerTray', 'posInt', 100],
  ['ovenTrayCapacity', 'posInt', 50],
  ['trayPrepMinutes', 'posInt', 180],
  ['prepStaffCount', 'posInt', 20],
  ['ovenBakeMinutes', 'posInt', 120],
  ['packagingMinutes', 'nonNegInt', 60],
];

const parseNum = (v: unknown, kind: NumKind, max: number): number | undefined => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v > max) return undefined;
  if (kind === 'posNum') return v > 0 ? v : undefined;
  if (kind === 'posInt') { const n = Math.trunc(v); return n > 0 ? n : undefined; }
  return v >= 0 ? Math.trunc(v) : undefined;
};

/** Valida se a string de data operacional está no formato ISO YYYY-MM-DD. */
export function isValidOperationDateIso(value: unknown): value is string {
  return typeof value === 'string' && ISO_DATE_PATTERN.test(value.trim());
}

/** Converte dados brutos do documento /settings/store em StoreSettings tipado com padrão fechado de turno. */
export function mapFirestoreDocToStoreSettings(
  data: Record<string, unknown>,
  toIso: (value: unknown) => string,
): StoreSettings {
  const storeAddress = typeof data.storeAddress === 'string' ? data.storeAddress.trim() : '';
  const numeric: Partial<Record<NumericKey, number>> = {};
  for (const [key, kind, max] of NUMERIC_FIELDS) {
    const parsed = parseNum(data[key], kind, max);
    if (parsed !== undefined) numeric[key] = parsed;
  }
  const activeOperationDate = isValidOperationDateIso(data.activeOperationDate)
    ? data.activeOperationDate.trim()
    : null;
  const shiftStatus = data.shiftStatus === 'open' ? 'open' : 'closed';
  const shiftOpenedAt = data.shiftOpenedAt ? toIso(data.shiftOpenedAt) : null;

  return {
    pixKey: String(data.pixKey ?? ''),
    pixMerchantName: String(data.pixMerchantName ?? ''),
    pixMerchantCity: String(data.pixMerchantCity ?? ''),
    ...(storeAddress ? { storeAddress } : {}),
    ...numeric,
    activeOperationDate,
    shiftStatus,
    shiftOpenedAt,
    updatedBy: String(data.updatedBy ?? ''),
    updatedAt: toIso(data.updatedAt),
  };
}

/** Monta payload sanitizado de atualização parcial das configurações da loja. */
export function buildStoreSettingsWritePayload(
  uid: string,
  input: StoreSettingsInput,
  timestampValue: unknown,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    pixKey: sanitizeText(input.pixKey, VALIDATION_LIMITS.pixKeyMax),
    pixMerchantName: sanitizeText(input.pixMerchantName, VALIDATION_LIMITS.pixMerchantNameMax),
    pixMerchantCity: sanitizeText(input.pixMerchantCity, VALIDATION_LIMITS.pixMerchantCityMax),
    updatedBy: uid,
    updatedAt: timestampValue,
  };
  if (input.storeAddress !== undefined) payload.storeAddress = sanitizeText(input.storeAddress, 200);
  for (const [key, kind, max] of NUMERIC_FIELDS) {
    if (input[key] !== undefined) payload[key] = parseNum(input[key], kind, max) ?? null;
  }
  return payload;
}
