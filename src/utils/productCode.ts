import type { Product, ProductCategory } from '@/src/types/catalog';
import {
  buildCategoryProductCodes, formatCategoryCode, getCategoryCodeRangeLabel,
  normalizeProductCode, PRODUCT_CODE_RANGES, suggestNextProductCodeForCategory,
  type ProductCodeAssignment, type ProductCodeRange,
} from './productCodeRanges';

export {
  buildCategoryProductCodes, formatCategoryCode, getCategoryCodeRangeLabel,
  normalizeProductCode, PRODUCT_CODE_RANGES, type ProductCodeAssignment, type ProductCodeRange,
};

/** Sugere o próximo código numérico livre (3 dígitos) na centena da categoria informada. */
export function suggestNextProductCode(
  products: Product[], category: ProductCategory = 'esfiha_salgada',
  reserved: Iterable<string> = [], excludeProductId?: string,
): string {
  return suggestNextProductCodeForCategory(products, category, reserved, excludeProductId);
}

/** Verifica se o código informado já pertence a outro produto cadastrado. */
export function hasDuplicateProductCode(products: Product[], code: string | undefined, editingId?: string): boolean {
  const target = normalizeProductCode(code);
  if (!target) return false;
  return products.some((product) => product.id !== editingId && normalizeProductCode(product.code) === target);
}

interface SearchScore {
  rank: number;
  position: number;
  length: number;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function findWordStartIndex(text: string, term: string): number {
  let from = 0;
  while (from <= text.length - term.length) {
    const idx = text.indexOf(term, from);
    if (idx === -1) return -1;
    if (idx === 0 || !/[a-z0-9]/.test(text[idx - 1])) return idx;
    from = idx + 1;
  }
  return -1;
}

function getSearchScore(product: Product, term: string): SearchScore | null {
  const code = normalizeSearchText(product.code ?? '');
  if (code) {
    if (code === term) return { rank: 0, position: 0, length: code.length };
    if (code.startsWith(term)) return { rank: 1, position: 0, length: code.length };
    if (code.includes(term)) return { rank: 2, position: code.indexOf(term), length: code.length };
  }

  const name = normalizeSearchText(product.name);
  if (name.startsWith(term)) return { rank: 3, position: 0, length: name.length };

  const wordIdx = findWordStartIndex(name, term);
  if (wordIdx > 0) return { rank: 4, position: wordIdx, length: name.length };

  const subIdx = name.indexOf(term);
  if (subIdx >= 0) return { rank: 5, position: subIdx, length: name.length };

  return null;
}

/** Filtra produtos por código ou nome, priorizando correspondência exata, início do nome e posição anterior da palavra. */
export function filterAndSortProductsByQuery(products: Product[], rawQuery: string): Product[] {
  const term = normalizeSearchText(rawQuery);
  if (!term) return products;

  return products
    .map((product, index) => ({ product, index, score: getSearchScore(product, term) }))
    .filter((entry): entry is { product: Product; index: number; score: SearchScore } => entry.score !== null)
    .sort((a, b) => {
      if (a.score.rank !== b.score.rank) return a.score.rank - b.score.rank;
      if (a.score.position !== b.score.position) return a.score.position - b.score.position;
      if (a.score.length !== b.score.length) return a.score.length - b.score.length;
      return a.index - b.index;
    })
    .map((entry) => entry.product);
}
