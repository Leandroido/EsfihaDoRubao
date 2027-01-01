import type { PackagingBreakdownItem } from '@/src/types/packaging';
import type { OrderInput } from '@/src/types/order';
import { isValidProductCategory } from './packagingMapper';
import { sanitizeText } from './validation';

const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function clampInt(value: unknown, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.trunc(value)))
    : min;
}

/** Normaliza e valida o array opcional `packagingBreakdown` vindo do Firestore ou da entrada. */
export function normalizeOrderPackagingBreakdown(raw: unknown): PackagingBreakdownItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 40)
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).ruleId === 'string' && ID_REGEX.test(String((entry as Record<string, unknown>).ruleId))))
    .map((entry) => ({
      ruleId: String(entry.ruleId),
      category: isValidProductCategory(entry.category) ? entry.category : 'outros',
      name: sanitizeText(typeof entry.name === 'string' ? entry.name : '', 80) || 'Embalagem',
      maxUnits: clampInt(entry.maxUnits, 1, 10_000),
      quantity: clampInt(entry.quantity, 1, 10_000),
      unitCostCents: clampInt(entry.unitCostCents, 0, 1_000_000),
      totalCostCents: clampInt(entry.totalCostCents, 0, 10_000_000),
    }));
}

/** Extrai os campos opcionais de embalagem ao mapear um documento de pedido do Firestore. */
export function extractOrderPackagingFields(data: Record<string, unknown>): {
  packagingCostCents?: number;
  packagingBreakdown?: PackagingBreakdownItem[];
} {
  const hasCost = typeof data.packagingCostCents === 'number' && Number.isFinite(data.packagingCostCents) && data.packagingCostCents >= 0;
  const breakdown = Array.isArray(data.packagingBreakdown) ? normalizeOrderPackagingBreakdown(data.packagingBreakdown) : undefined;
  return {
    ...(hasCost ? { packagingCostCents: clampInt(data.packagingCostCents, 0, 10_000_000) } : {}),
    ...(breakdown !== undefined ? { packagingBreakdown: breakdown } : {}),
  };
}

/** Sanitiza `packagingCostCents` e `packagingBreakdown` para gravação segura em `/orders`. */
export function sanitizeOrderPackagingInput(input: Pick<OrderInput, 'packagingCostCents' | 'packagingBreakdown'>): {
  packagingCostCents?: number;
  packagingBreakdown?: PackagingBreakdownItem[];
} {
  const hasCost = typeof input.packagingCostCents === 'number' && Number.isFinite(input.packagingCostCents) && input.packagingCostCents >= 0;
  const breakdown = Array.isArray(input.packagingBreakdown) ? normalizeOrderPackagingBreakdown(input.packagingBreakdown) : undefined;
  return {
    ...(hasCost ? { packagingCostCents: clampInt(input.packagingCostCents, 0, 10_000_000) } : {}),
    ...(breakdown !== undefined ? { packagingBreakdown: breakdown } : {}),
  };
}
