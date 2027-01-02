import type { ProductComponent, ProductIngredient } from '@/src/types/catalog';
import type { OrderItem } from '@/src/types/order';

const isCents = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;

const isBoundedText = (v: unknown, min: number, max: number): v is string =>
  typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;

const isPositiveQty = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max;

/** Valida todos os itens de um pedido quanto a quantidade, valores inteiros em centavos e limites de texto. */
export function validateOrderItems(items: OrderItem[]): string | null {
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > 999) {
      return 'Todos os itens devem ter quantidade válida e preço não negativo.';
    }
    if (!isCents(item.unitPriceCents, 1_000_000)) {
      return 'Todos os itens devem ter quantidade válida e preço não negativo.';
    }
    if (!isBoundedText(item.productName, 1, 80) || typeof item.productId !== 'string' || item.productId.length > 128) {
      return 'Nome ou identificador de item fora do limite permitido.';
    }
    if (typeof item.notes !== 'string' || item.notes.length > 120) {
      return 'Observação de item deve ter até 120 caracteres.';
    }
  }
  return null;
}

/** Valida todos os ingredientes de um produto ou insumo composto quanto a quantidade, custos e limites de texto. */
export function validateIngredientList(list: ProductIngredient[]): string | null {
  for (const item of list) {
    if (!isPositiveQty(item.quantity, 100_000)) {
      return 'Todos os ingredientes devem ter quantidade maior que zero.';
    }
    if (!isCents(item.unitCostCents, 1_000_000) || !isCents(item.totalCostCents, 10_000_000)) {
      return 'Custos de ingrediente inválidos ou acima do limite permitido.';
    }
    if (!isBoundedText(item.ingredientName, 1, 80) || !isBoundedText(item.unit, 1, 12)) {
      return 'Nome ou unidade de ingrediente fora do limite permitido.';
    }
    if (typeof item.ingredientId !== 'string' || item.ingredientId.length > 128) {
      return 'Identificador de ingrediente inválido.';
    }
  }
  return null;
}

/** Valida todos os produtos componentes de um combo/produto composto quanto a quantidade, custos e limites de texto. */
export function validateProductComponents(list: ProductComponent[]): string | null {
  for (const item of list) {
    if (!isPositiveQty(item.quantity, 999)) {
      return 'Todos os componentes do combo devem ter quantidade maior que zero.';
    }
    if (!isCents(item.unitCostCents, 1_000_000) || !isCents(item.totalCostCents, 10_000_000)) {
      return 'Custos de componente inválidos ou acima do limite permitido.';
    }
    if (!isBoundedText(item.productName, 1, 80) || !isBoundedText(item.productId, 1, 128)) {
      return 'Nome ou identificador de componente fora do limite permitido.';
    }
  }
  return null;
}
