import type { Product } from '@/src/types/catalog';

/** Normaliza o código do produto removendo espaços e padronizando em maiúsculas. */
export function normalizeProductCode(code?: string): string {
  return (code ?? '').trim().toUpperCase();
}

/** Sugere o próximo código numérico sequencial livre com base nos produtos existentes. */
export function suggestNextProductCode(products: Product[], reserved: Iterable<string> = []): string {
  const used = new Set<string>(Array.from(reserved, normalizeProductCode).filter(Boolean));
  let maxNumeric = 0;

  for (const product of products) {
    const code = normalizeProductCode(product.code);
    if (!code) continue;
    used.add(code);
    if (/^\d+$/.test(code)) {
      const value = Number(code);
      if (Number.isSafeInteger(value) && value > maxNumeric) maxNumeric = value;
    }
  }

  let next = maxNumeric + 1;
  while (used.has(String(next))) next += 1;
  return String(next);
}

/** Verifica se o código informado já pertence a outro produto cadastrado. */
export function hasDuplicateProductCode(products: Product[], code: string | undefined, editingId?: string): boolean {
  const target = normalizeProductCode(code);
  if (!target) return false;
  return products.some((product) => product.id !== editingId && normalizeProductCode(product.code) === target);
}

function getSearchRank(product: Product, term: string): number {
  const code = (product.code ?? '').trim().toLowerCase();
  if (code) {
    if (code === term) return 0;
    if (code.startsWith(term)) return 1;
    if (code.includes(term)) return 2;
  }
  return product.name.toLowerCase().includes(term) ? 3 : -1;
}

/** Filtra produtos por código ou nome, priorizando correspondência exata e prefixo de código. */
export function filterAndSortProductsByQuery(products: Product[], rawQuery: string): Product[] {
  const term = rawQuery.trim().toLowerCase();
  if (!term) return products;

  return products
    .map((product, index) => ({ product, index, rank: getSearchRank(product, term) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.index - b.index))
    .map((entry) => entry.product);
}
