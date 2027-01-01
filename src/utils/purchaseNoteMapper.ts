import type {
  Ingredient,
  IngredientPriceHistoryEntry,
  PurchaseNote,
  PurchaseNoteInput,
  PurchaseNoteItem,
} from '@/src/types/catalog';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

/** Extrai e sanitiza metadados opcionais de marca, embalagem e preço total sem campos indefinidos. */
export function extractPurchasePackageMeta(raw: Record<string, unknown> | PurchaseNoteItem) {
  const rec = raw as Record<string, unknown>;
  const brand = typeof rec.brand === 'string' ? sanitizeText(rec.brand, 60) : '';
  const packageQuantity =
    typeof rec.packageQuantity === 'number' && Number.isFinite(rec.packageQuantity) && rec.packageQuantity > 0
      ? Number(rec.packageQuantity)
      : undefined;
  const packageUnit = typeof rec.packageUnit === 'string' ? sanitizeText(rec.packageUnit, 12) : '';
  const totalPriceCents =
    typeof rec.totalPriceCents === 'number' && Number.isFinite(rec.totalPriceCents) && rec.totalPriceCents >= 0
      ? Math.trunc(rec.totalPriceCents)
      : undefined;
  return {
    ...(brand ? { brand } : {}),
    ...(packageQuantity !== undefined ? { packageQuantity } : {}),
    ...(packageUnit ? { packageUnit } : {}),
    ...(totalPriceCents !== undefined ? { totalPriceCents } : {}),
  };
}

/** Normaliza itens de nota de compra garantindo limites de texto e valores inteiros. */
function normalizePurchaseNoteItems(items: PurchaseNoteItem[]): PurchaseNoteItem[] {
  return items.slice(0, 60).map((item) => ({
    ingredientId: sanitizeText(String(item.ingredientId ?? ''), 128),
    ingredientName: sanitizeText(String(item.ingredientName ?? ''), VALIDATION_LIMITS.ingredientNameMax),
    unit: item.unit ?? 'un',
    previousCostCents: item.previousCostCents === null ? null : Math.max(0, Math.trunc(item.previousCostCents)),
    newCostCents: Math.max(0, Math.trunc(item.newCostCents)),
    isNew: Boolean(item.isNew),
    ...extractPurchasePackageMeta(item),
  }));
}

/** Sanitiza cabeçalho de nota de compra para gravação no Firestore. */
export function sanitizePurchaseNoteHeader(input: Pick<PurchaseNoteInput, 'noteDate' | 'supplier' | 'notes'>) {
  return {
    noteDate: input.noteDate.trim().slice(0, 10),
    supplier: sanitizeText(input.supplier, 80),
    notes: sanitizeText(input.notes, 200),
  };
}

/** Converte documento bruto do Firestore em PurchaseNote tipada. */
export function mapFirestoreDocToPurchaseNote(
  id: string,
  data: Record<string, unknown>,
  toIso: (value: unknown) => string,
): PurchaseNote {
  const rawItems = Array.isArray(data.items) ? (data.items as PurchaseNoteItem[]) : [];
  const items = normalizePurchaseNoteItems(rawItems);
  return {
    id,
    noteDate: String(data.noteDate ?? ''),
    supplier: String(data.supplier ?? ''),
    notes: String(data.notes ?? ''),
    items,
    itemsCount: Number(data.itemsCount ?? items.length),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
  };
}

/** Converte documento bruto do Firestore em registro de histórico de preço de ingrediente. */
export function mapFirestoreDocToPriceHistoryEntry(
  id: string,
  data: Record<string, unknown>,
  toIso: (value: unknown) => string,
): IngredientPriceHistoryEntry {
  return {
    id,
    ingredientId: String(data.ingredientId ?? ''),
    ingredientName: String(data.ingredientName ?? ''),
    unit: (data.unit as Ingredient['unit']) ?? 'un',
    previousCostCents: data.previousCostCents === null || data.previousCostCents === undefined ? null : Number(data.previousCostCents),
    newCostCents: Number(data.newCostCents ?? 0),
    source: data.source === 'nota_compra' ? 'nota_compra' : 'manual',
    noteId: typeof data.noteId === 'string' && data.noteId ? data.noteId : null,
    supplier: String(data.supplier ?? ''),
    noteDate: String(data.noteDate ?? ''),
    ...extractPurchasePackageMeta(data),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
  };
}
