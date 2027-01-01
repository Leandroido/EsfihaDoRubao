import type { Ingredient, IngredientInput } from '@/src/types/catalog';
import { calculateCompositeIngredientUnitCostCents } from './ingredientMath';
import { normalizeProductIngredients } from './productMapper';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

/** Normaliza e deduplica lista de aliases de fornecedores respeitando limite de 30 itens de até 120 chars. */
export function normalizeSupplierAliases(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = sanitizeText(item, 120);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 30) break;
  }
  return result;
}

/** Mescla um novo alias de fornecedor à lista existente sem duplicar (máximo 30 itens). */
export function mergeSupplierAliases(existing: string[] | undefined, incoming: string | undefined): string[] {
  const base = normalizeSupplierAliases(existing ?? []);
  if (!incoming) return base;
  return normalizeSupplierAliases([...base, incoming]);
}

/** Monta o payload sanitizado de ingrediente simples ou composto para gravação no Firestore. */
export function buildIngredientPayload(input: IngredientInput) {
  const isComposite = Boolean(input.isComposite);
  const components = isComposite ? normalizeProductIngredients(input.components) : [];
  const yieldQuantity = isComposite && input.yieldQuantity && input.yieldQuantity > 0
    ? Number(input.yieldQuantity)
    : 1;
  const costCents = isComposite
    ? calculateCompositeIngredientUnitCostCents(components, yieldQuantity)
    : Math.max(0, Math.trunc(input.costCents));
  const lastBrand = typeof input.lastBrand === 'string' ? sanitizeText(input.lastBrand, 60) : '';
  const supplierAliases = input.supplierAliases !== undefined ? normalizeSupplierAliases(input.supplierAliases) : undefined;

  return {
    name: sanitizeText(input.name, VALIDATION_LIMITS.ingredientNameMax),
    unit: input.unit,
    costCents,
    isComposite,
    yieldQuantity,
    components,
    ...(supplierAliases !== undefined ? { supplierAliases } : {}),
    ...(lastBrand ? { lastBrand } : {}),
    active: input.active,
  };
}

/** Converte documento bruto do Firestore em objeto Ingredient tipado. */
export function mapFirestoreDocToIngredient(
  id: string,
  data: Record<string, unknown>,
  toIso: (value: unknown) => string,
): Ingredient {
  const components = normalizeProductIngredients(data.components);
  const isComposite = Boolean(data.isComposite) || components.length > 0;
  const yieldQuantity = typeof data.yieldQuantity === 'number' && data.yieldQuantity > 0 ? data.yieldQuantity : 1;
  const supplierAliases = normalizeSupplierAliases(data.supplierAliases);
  const lastBrand = typeof data.lastBrand === 'string' ? sanitizeText(data.lastBrand, 60) : '';

  return {
    id,
    name: String(data.name ?? ''),
    unit: (data.unit as Ingredient['unit']) ?? 'un',
    costCents: Number(data.costCents ?? 0),
    isComposite,
    yieldQuantity,
    components,
    ...(supplierAliases.length > 0 ? { supplierAliases } : {}),
    ...(lastBrand ? { lastBrand } : {}),
    active: Boolean(data.active),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}
