import type { Product, ProductComponent, ProductIngredient, ProductInput } from '@/src/types/catalog';
import { calculateCompositeCostCents, calculateProductCostCents } from './ingredientMath';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

/** Normaliza lista de ingredientes vinda do Firestore ou do formulário. */
export function normalizeProductIngredients(raw: unknown): ProductIngredient[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, VALIDATION_LIMITS.maxIngredientsPerProduct).map((item) => {
    const row = item as Record<string, unknown>;
    return {
      ingredientId: sanitizeText(String(row.ingredientId ?? ''), 128),
      ingredientName: sanitizeText(String(row.ingredientName ?? ''), VALIDATION_LIMITS.ingredientNameMax),
      unit: (row.unit as ProductIngredient['unit']) ?? 'un',
      quantity: Number(row.quantity ?? 1),
      unitCostCents: Math.max(0, Math.trunc(Number(row.unitCostCents ?? 0))),
      totalCostCents: Math.max(0, Math.trunc(Number(row.totalCostCents ?? 0))),
    };
  });
}

/** Normaliza lista de produtos componentes de um produto composto. */
function normalizeProductComponents(raw: unknown): ProductComponent[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, VALIDATION_LIMITS.maxComponentsPerProduct).map((item) => {
    const row = item as Record<string, unknown>;
    return {
      productId: sanitizeText(String(row.productId ?? ''), 128),
      productName: sanitizeText(String(row.productName ?? ''), VALIDATION_LIMITS.productNameMax),
      quantity: Number(row.quantity ?? 1),
      unitCostCents: Math.max(0, Math.trunc(Number(row.unitCostCents ?? 0))),
      totalCostCents: Math.max(0, Math.trunc(Number(row.totalCostCents ?? 0))),
    };
  });
}

/** Monta payload sanitizado de produto simples ou composto para gravação no Firestore. */
export function buildProductPayload(input: ProductInput) {
  const isComposite = Boolean(input.isComposite);
  const ingredients = isComposite ? [] : normalizeProductIngredients(input.ingredients);
  const components = isComposite ? normalizeProductComponents(input.components) : [];
  const costCents = isComposite
    ? calculateCompositeCostCents(components)
    : ingredients.length > 0
      ? calculateProductCostCents(ingredients)
      : Math.max(0, Math.trunc(input.costCents ?? 0));

  const hasPrepWeight = typeof input.prepWeight === 'number' && Number.isFinite(input.prepWeight) && input.prepWeight >= 0;
  return {
    code: sanitizeText(input.code ?? '', VALIDATION_LIMITS.productCodeMax).toUpperCase(),
    name: sanitizeText(input.name, VALIDATION_LIMITS.productNameMax),
    category: input.category,
    priceCents: Math.trunc(input.priceCents),
    costCents,
    prepWeight: hasPrepWeight ? Math.min(100, input.prepWeight!) : null,
    ingredients,
    isComposite,
    components,
    active: input.active,
    unavailable: Boolean(input.unavailable),
  };
}

/** Converte documento bruto do Firestore em objeto Product tipado. */
export function mapFirestoreDocToProduct(
  id: string,
  data: Record<string, unknown>,
  toIso: (value: unknown) => string,
): Product {
  const ingredients = normalizeProductIngredients(data.ingredients);
  const components = normalizeProductComponents(data.components);
  const isComposite = Boolean(data.isComposite) || components.length > 0;
  const fallbackCost = isComposite ? calculateCompositeCostCents(components) : calculateProductCostCents(ingredients);
  const code = typeof data.code === 'string' ? data.code.trim() : '';

  const prepWeight = typeof data.prepWeight === 'number' && Number.isFinite(data.prepWeight) && data.prepWeight >= 0
    ? data.prepWeight
    : undefined;
  return {
    id,
    ...(code ? { code } : {}),
    name: String(data.name ?? ''),
    category: data.category as Product['category'],
    priceCents: Number(data.priceCents ?? 0),
    costCents: typeof data.costCents === 'number' ? data.costCents : fallbackCost,
    ...(prepWeight !== undefined ? { prepWeight } : {}),
    ingredients,
    isComposite,
    components,
    active: Boolean(data.active),
    unavailable: Boolean(data.unavailable),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}
