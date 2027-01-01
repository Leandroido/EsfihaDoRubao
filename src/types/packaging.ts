import type { ProductCategory } from './catalog';

/**
 * Regra dinâmica de embalagem por categoria de produto persistida em `/packagingRules`.
 * Custos são sempre armazenados como inteiros em centavos (`*Cents`).
 */
export interface PackagingRule {
  id: string;
  category: ProductCategory;
  name: string;
  maxUnits: number;
  unitCostCents: number;
  /** Quando informado, prioriza o `costCents` atual do insumo em `/ingredients`. */
  ingredientId: string | null;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada para criação ou edição de regra de embalagem. */
export interface PackagingRuleInput {
  category: ProductCategory;
  name: string;
  maxUnits: number;
  unitCostCents: number;
  ingredientId: string | null;
  active: boolean;
}

/** Item consolidado do detalhamento de embalagens utilizadas em um pedido. */
export interface PackagingBreakdownItem {
  ruleId: string;
  category: ProductCategory;
  name: string;
  maxUnits: number;
  quantity: number;
  unitCostCents: number;
  totalCostCents: number;
}

/** Resultado completo do cálculo de embalagens de um pedido. */
export interface OrderPackagingResult {
  totalPackagingCostCents: number;
  breakdown: PackagingBreakdownItem[];
}

/** Forma mínima de um item de pedido para agrupamento e cálculo de embalagem. */
export interface PackagingOrderItem {
  productId: string;
  quantity: number;
  category?: ProductCategory;
  components?: Array<{
    productId: string;
    quantity: number;
    category?: ProductCategory;
  }>;
}
