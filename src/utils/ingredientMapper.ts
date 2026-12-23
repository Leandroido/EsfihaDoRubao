import type { Ingredient, IngredientInput } from '@/src/types/catalog';
import { calculateCompositeIngredientUnitCostCents } from './ingredientMath';
import { normalizeProductIngredients } from './productMapper';
import { sanitizeText, VALIDATION_LIMITS } from './validation';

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

  return {
    name: sanitizeText(input.name, VALIDATION_LIMITS.ingredientNameMax),
    unit: input.unit,
    costCents,
    isComposite,
    yieldQuantity,
    components,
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

  return {
    id,
    name: String(data.name ?? ''),
    unit: (data.unit as Ingredient['unit']) ?? 'un',
    costCents: Number(data.costCents ?? 0),
    isComposite,
    yieldQuantity,
    components,
    active: Boolean(data.active),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}
