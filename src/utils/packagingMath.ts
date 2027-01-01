import type { Ingredient, Product, ProductCategory } from '@/src/types/catalog';
import type { OrderPackagingResult, PackagingBreakdownItem, PackagingOrderItem, PackagingRule } from '@/src/types/packaging';

type IngredientLookup = ReadonlyMap<string, Pick<Ingredient, 'costCents'>> | Readonly<Record<string, Pick<Ingredient, 'costCents'>>>;
type ProductLookup = ReadonlyMap<string, Pick<Product, 'category' | 'isComposite' | 'components'>> | Readonly<Record<string, Pick<Product, 'category' | 'isComposite' | 'components'>>>;

function lookup<T>(src: ReadonlyMap<string, T> | Readonly<Record<string, T>> | undefined, id: string): T | undefined {
  if (!src) return undefined;
  return src instanceof Map ? src.get(id) : (src as Readonly<Record<string, T>>)[id];
}

function resolveUnitCostCents(rule: PackagingRule, ingredientsMap: IngredientLookup): number {
  if (rule.ingredientId) {
    const ing = lookup(ingredientsMap, rule.ingredientId);
    if (ing && Number.isFinite(ing.costCents) && ing.costCents >= 0) return Math.trunc(ing.costCents);
  }
  return Math.max(0, Math.trunc(rule.unitCostCents));
}

function addItemUnits(
  item: PackagingOrderItem,
  multiplier: number,
  unitsByCategory: Map<ProductCategory, number>,
  productsMap: ProductLookup | undefined,
  visited: Set<string>,
): void {
  const qty = Number.isFinite(item.quantity) ? item.quantity * multiplier : 0;
  if (qty <= 0) return;

  const product = lookup(productsMap, item.productId);
  const comps = item.components?.length ? item.components : (product?.isComposite && product.components?.length ? product.components : null);
  if (comps && !visited.has(item.productId) && visited.size < 6) {
    const nextVisited = new Set(visited).add(item.productId);
    for (const comp of comps) addItemUnits(comp, qty, unitsByCategory, productsMap, nextVisited);
    return;
  }

  const category: ProductCategory = item.category ?? product?.category ?? 'outros';
  unitsByCategory.set(category, (unitsByCategory.get(category) ?? 0) + qty);
}

/**
 * Calcula o custo total e o detalhamento de embalagens de um pedido agrupado por categoria.
 * Desmembra combos em componentes, prioriza o `costCents` atual do insumo vinculado (`ingredientId`)
 * e preenche pela maior embalagem aplicando menor encaixe ao restante.
 */
export function calculateOrderPackaging(
  items: readonly PackagingOrderItem[],
  packagingRules: readonly PackagingRule[],
  ingredientsMap: IngredientLookup = new Map(),
  productsMap?: ProductLookup,
): OrderPackagingResult {
  const unitsByCategory = new Map<ProductCategory, number>();
  for (const item of items) addItemUnits(item, 1, unitsByCategory, productsMap, new Set());

  const breakdown: PackagingBreakdownItem[] = [];
  for (const [category, rawUnits] of unitsByCategory.entries()) {
    const totalUnits = Math.ceil(rawUnits);
    if (totalUnits <= 0) continue;

    const rules = packagingRules
      .filter((r) => r.active && r.category === category && r.maxUnits > 0)
      .map((rule) => ({ rule, unitCostCents: resolveUnitCostCents(rule, ingredientsMap) }))
      .sort((a, b) => a.rule.maxUnits - b.rule.maxUnits || a.unitCostCents - b.unitCostCents);
    if (rules.length === 0) continue;

    const maxEntry = rules[rules.length - 1];
    const used = new Map<string, PackagingBreakdownItem>();
    const addUsage = (entry: { rule: PackagingRule; unitCostCents: number }, count: number): void => {
      if (count <= 0) return;
      const cur = used.get(entry.rule.id);
      if (cur) { cur.quantity += count; cur.totalCostCents = cur.quantity * cur.unitCostCents; return; }
      used.set(entry.rule.id, {
        ruleId: entry.rule.id, category, name: entry.rule.name, maxUnits: entry.rule.maxUnits,
        quantity: count, unitCostCents: entry.unitCostCents, totalCostCents: count * entry.unitCostCents,
      });
    };

    const fullCount = totalUnits > maxEntry.rule.maxUnits ? Math.floor(totalUnits / maxEntry.rule.maxUnits) : 0;
    const remainder = fullCount > 0 ? totalUnits % maxEntry.rule.maxUnits : totalUnits;
    addUsage(maxEntry, fullCount);
    if (remainder > 0) addUsage(rules.find((e) => e.rule.maxUnits >= remainder) ?? maxEntry, 1);
    breakdown.push(...used.values());
  }

  return { totalPackagingCostCents: breakdown.reduce((sum, e) => sum + e.totalCostCents, 0), breakdown };
}
