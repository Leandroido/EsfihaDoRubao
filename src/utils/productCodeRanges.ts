import type { Product, ProductCategory } from '@/src/types/catalog';
import { PRODUCT_CATEGORY_ORDER } from './orderFormat';

/** Faixa numérica reservada para os códigos de cada categoria do cardápio. */
export interface ProductCodeRange { start: number; end: number; }

/** Mapa oficial de centenas por categoria (001–099, 100–199, 200–299, 300–399 e 400–499). */
export const PRODUCT_CODE_RANGES: Record<ProductCategory, ProductCodeRange> = {
  esfiha_salgada: { start: 1, end: 99 },
  esfiha_doce: { start: 100, end: 199 },
  bebida: { start: 200, end: 299 },
  combo: { start: 300, end: 399 },
  outros: { start: 400, end: 499 },
};

/** Atualização de código sugerida para um produto ao recadastrar por categoria. */
export interface ProductCodeAssignment { id: string; code: string; }

/** Normaliza o código do produto removendo espaços e padronizando em maiúsculas. */
export function normalizeProductCode(code?: string): string {
  return (code ?? '').trim().toUpperCase();
}

/** Formata um número inteiro positivo com no mínimo 3 dígitos (ex.: 1 -> "001"). */
export function formatCategoryCode(value: number): string {
  return String(value).padStart(3, '0');
}

/** Retorna o rótulo legível da faixa de códigos da categoria (ex.: "001–099"). */
export function getCategoryCodeRangeLabel(category: ProductCategory): string {
  const { start, end } = PRODUCT_CODE_RANGES[category];
  return `${formatCategoryCode(start)}–${formatCategoryCode(end)}`;
}

function parseNumericCode(code: string): number | null {
  if (!/^\d+$/.test(code)) return null;
  const value = Number(code);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Sugere o próximo código livre (3 dígitos) dentro da centena da categoria informada. */
export function suggestNextProductCodeForCategory(
  products: Product[], category: ProductCategory, reserved: Iterable<string> = [], excludeProductId?: string,
): string {
  const { start, end } = PRODUCT_CODE_RANGES[category];
  const usedStrings = new Set<string>();
  const usedNumbers = new Set<number>();
  let maxInRange = 0;

  const markUsed = (rawCode: string, belongsToCategory: boolean) => {
    const normalized = normalizeProductCode(rawCode);
    if (!normalized) return;
    usedStrings.add(normalized);
    const num = parseNumericCode(normalized);
    if (num === null) return;
    usedNumbers.add(num);
    if (belongsToCategory && num >= start && num <= end && num > maxInRange) maxInRange = num;
  };

  for (const raw of reserved) markUsed(raw, true);
  for (const product of products) {
    if (product.id === excludeProductId || !product.code) continue;
    markUsed(product.code, product.category === category);
  }

  const isFree = (num: number) => !usedNumbers.has(num) && !usedStrings.has(formatCategoryCode(num));
  let candidate = maxInRange > 0 ? maxInRange + 1 : start;
  if (candidate <= end && isFree(candidate)) return formatCategoryCode(candidate);

  if (candidate > end) {
    for (let gap = start; gap <= end; gap += 1) {
      if (isFree(gap)) return formatCategoryCode(gap);
    }
  }

  candidate = Math.max(candidate, start);
  while (!isFree(candidate)) candidate += 1;
  return formatCategoryCode(candidate);
}

/** Calcula os novos códigos sequenciais por categoria (ordenados alfabeticamente) apenas para itens que mudaram. */
export function buildCategoryProductCodes(products: Product[]): ProductCodeAssignment[] {
  const assignments: ProductCodeAssignment[] = [];
  for (const category of PRODUCT_CATEGORY_ORDER) {
    const { start } = PRODUCT_CODE_RANGES[category];
    const items = products
      .filter((product) => product.category === category)
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id));

    items.forEach((product, index) => {
      const nextCode = formatCategoryCode(start + index);
      if (normalizeProductCode(product.code) !== nextCode) assignments.push({ id: product.id, code: nextCode });
    });
  }
  return assignments;
}
