import type { Ingredient, IngredientUnit, PurchaseNote, UnitConversion } from '@/src/types/catalog';
import { DEFAULT_UNIT_CONVERSIONS } from './unitConversion';
import { normalizeZoneName } from './zoneLookup';

/** Ingrediente selecionado (existente ou recém-criado) na linha de entrada da nota de compra. */
export interface SelectedNoteIngredient {
  ingredientId: string;
  ingredientName: string;
  unit: IngredientUnit;
  previousCostCents: number | null;
  lastBrand?: string;
  isNew: boolean;
}

/** Combina conversões cadastradas com as conversões padrão para pares ainda não configurados. */
export function mergeWithDefaultConversions(conversions: UnitConversion[]): UnitConversion[] {
  const existingPairs = new Set(conversions.map((c) => `${c.fromUnit.toLowerCase()}->${c.toUnit.toLowerCase()}`));
  const fallbacks: UnitConversion[] = DEFAULT_UNIT_CONVERSIONS
    .filter((d) => !existingPairs.has(`${d.fromUnit}->${d.toUnit}`))
    .map((d, idx) => ({ id: `def-${idx}`, ...d, ownerId: '', createdAt: '', updatedAt: '' }));
  return [...conversions, ...fallbacks];
}

/** Filtra ingredientes simples ativos por nome, última marca ou aliases memorizados (sem acento). */
export function filterIngredientsByQuery(
  ingredients: Ingredient[],
  query: string,
  excludedIds: Set<string>,
): Ingredient[] {
  const available = ingredients.filter((ing) => ing.active && !ing.isComposite && !excludedIds.has(ing.id));
  const term = normalizeZoneName(query);
  if (!term) return available;
  return available.filter((ing) => {
    if (normalizeZoneName(ing.name).includes(term)) return true;
    if (ing.lastBrand && normalizeZoneName(ing.lastBrand).includes(term)) return true;
    return (ing.supplierAliases ?? []).some((alias) => normalizeZoneName(alias).includes(term));
  });
}

/** Verifica se já existe ingrediente cadastrado com o mesmo nome normalizado. */
export function hasExactIngredientName(ingredients: Ingredient[], query: string): boolean {
  const term = normalizeZoneName(query);
  if (!term) return false;
  return ingredients.some((ing) => ing.active && !ing.isComposite && normalizeZoneName(ing.name) === term);
}

/** Reúne sugestões únicas de marcas já usadas para o ingrediente informado. */
export function collectBrandSuggestions(
  ingredientId: string,
  lastBrand: string | undefined,
  notes: PurchaseNote[],
): string[] {
  const seen = new Set<string>();
  const brands: string[] = [];
  const push = (raw?: string) => {
    const clean = raw?.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    brands.push(clean);
  };
  push(lastBrand);
  for (const note of notes) {
    for (const item of note.items) {
      if (item.ingredientId === ingredientId) push(item.brand);
    }
    if (brands.length >= 12) break;
  }
  return brands;
}

/** Calcula a variação percentual entre o custo anterior e o novo custo unitário. */
export function calculateCostVariationPercent(
  previousCostCents: number | null,
  newCostCents: number,
): number | null {
  if (previousCostCents === null || previousCostCents <= 0) return null;
  return ((newCostCents - previousCostCents) / previousCostCents) * 100;
}

/** Formata a variação percentual para exibição no padrão pt-BR (ex.: "+12,5%" ou "-8,0%"). */
export function formatVariationLabel(variationPct: number | null): string | null {
  if (variationPct === null) return null;
  if (Math.abs(variationPct) < 0.05) return '0,0%';
  const prefix = variationPct > 0 ? '+' : '-';
  const formatted = Math.abs(variationPct).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${prefix}${formatted}%`;
}
