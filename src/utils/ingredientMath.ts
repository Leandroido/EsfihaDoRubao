import type { Ingredient, Product, ProductComponent, ProductIngredient } from '@/src/types/catalog';

/** Calcula o custo total em centavos de um único ingrediente com base na quantidade. */
export function calculateIngredientLineCostCents(unitCostCents: number, quantity: number): number {
  if (!Number.isFinite(unitCostCents) || !Number.isFinite(quantity)) return 0;
  if (unitCostCents < 0 || quantity <= 0) return 0;
  return Math.round(Math.trunc(unitCostCents) * quantity);
}

/** Soma o custo total em centavos de todos os ingredientes vinculados a um produto ou receita base. */
export function calculateProductCostCents(ingredients: ProductIngredient[]): number {
  return ingredients.reduce((sum, item) => sum + Math.max(0, Math.trunc(item.totalCostCents)), 0);
}

/** Calcula o custo unitário em centavos de um ingrediente composto dividido pelo rendimento. */
export function calculateCompositeIngredientUnitCostCents(components: ProductIngredient[], yieldQuantity: number): number {
  const totalCostCents = calculateProductCostCents(components);
  if (!Number.isFinite(yieldQuantity) || yieldQuantity <= 0) return totalCostCents;
  return Math.round(totalCostCents / yieldQuantity);
}

/** Soma o custo total em centavos dos itens que formam um produto composto. */
export function calculateCompositeCostCents(components: ProductComponent[]): number {
  return components.reduce((sum, item) => sum + Math.max(0, Math.trunc(item.totalCostCents)), 0);
}

/** Recalcula ingredientes compostos impactados pela atualização de preço dos insumos simples. */
export function recalculateCompositeIngredients(
  allIngredients: Ingredient[],
  updatedCostsById: ReadonlyMap<string, number>,
): Array<{ ingredient: Ingredient; newCostCents: number; updatedComponents: ProductIngredient[] }> {
  const results: Array<{ ingredient: Ingredient; newCostCents: number; updatedComponents: ProductIngredient[] }> = [];
  for (const ing of allIngredients) {
    if (!ing.isComposite || !ing.components || ing.components.length === 0) continue;
    if (!ing.components.some((c) => updatedCostsById.has(c.ingredientId))) continue;
    const updatedComponents = ing.components.map((comp) => {
      const nextUnit = updatedCostsById.get(comp.ingredientId);
      if (nextUnit === undefined) return comp;
      return { ...comp, unitCostCents: nextUnit, totalCostCents: calculateIngredientLineCostCents(nextUnit, comp.quantity) };
    });
    const newCostCents = calculateCompositeIngredientUnitCostCents(updatedComponents, ing.yieldQuantity ?? 1);
    results.push({ ingredient: ing, newCostCents, updatedComponents });
  }
  return results;
}

/**
 * Retorna o custo unitário em centavos quando o produto possui ingredientes cadastrados
 * (diretamente ou via todos os seus componentes), ou null caso contrário.
 */
export function getProductIngredientCostCents(
  product: Pick<Product, 'costCents' | 'ingredients' | 'isComposite' | 'components'>,
  productsById?: ReadonlyMap<string, Product>,
): number | null {
  if (product.ingredients && product.ingredients.length > 0) {
    if (typeof product.costCents === 'number' && Number.isFinite(product.costCents) && product.costCents >= 0) {
      return Math.trunc(product.costCents);
    }
    return calculateProductCostCents(product.ingredients);
  }
  if (!product.isComposite || !product.components || product.components.length === 0) return null;
  if (productsById) {
    let sum = 0;
    for (const comp of product.components) {
      const target = productsById.get(comp.productId);
      const unitCost = target ? getProductIngredientCostCents(target) : (comp.unitCostCents > 0 ? comp.unitCostCents : null);
      if (unitCost === null) return null;
      sum += calculateIngredientLineCostCents(unitCost, comp.quantity);
    }
    return sum;
  }
  return product.components.every((c) => c.unitCostCents > 0) ? calculateCompositeCostCents(product.components) : null;
}

/** Calcula o lucro unitário em centavos quando há ingredientes cadastrados, ou null caso contrário. */
export function calculateProductProfitCents(
  product: Pick<Product, 'priceCents' | 'costCents' | 'ingredients' | 'isComposite' | 'components'>,
  productsById?: ReadonlyMap<string, Product>,
): number | null {
  const costCents = getProductIngredientCostCents(product, productsById);
  return costCents === null ? null : Math.trunc(product.priceCents) - costCents;
}

/** Converte texto de quantidade (ex.: "1,5" ou "2") para número positivo ou null. */
export function parseQuantity(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned || !/^\d+(\.\d{1,3})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value > 0 && value <= 100_000 ? value : null;
}
