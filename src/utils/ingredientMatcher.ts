import type { Ingredient, IngredientUnit } from '@/src/types/catalog';
import { sanitizeText, VALIDATION_LIMITS } from './validation';
import { normalizeZoneName } from './zoneLookup';

export type IngredientMatchStatus = 'auto' | 'suggested' | 'unmatched';

/** Item normalizado extraído de nota (XML NF-e ou texto de cupom) com vínculo ao catálogo. */
export interface MatchedPurchaseItem {
  ingredientId: string;
  ingredientName: string;
  unit: IngredientUnit;
  previousCostCents: number | null;
  isNew: boolean;
  packageQuantity: number;
  packageUnit: IngredientUnit;
  totalPriceCents: number;
  supplierAlias: string;
  xmlDescription: string;
  matchStatus: IngredientMatchStatus;
}

const STOPWORDS = new Set([
  'pct', 'fd', 'cx', 'kg', 'gr', 'g', 'ml', 'lt', 'l', 'un', 'und', 'pc', 'sc', 'emb',
  'de', 'da', 'do', 'dos', 'das', 'com', 'em', 'para', 'sem', 'e', 'c',
]);

const UNIT_ALIASES: Record<string, string> = {
  kg: 'kg', kgs: 'kg', quilo: 'kg', quilos: 'kg',
  g: 'g', gr: 'g', grs: 'g', grama: 'g', gramas: 'g',
  l: 'l', lt: 'l', lts: 'l', litro: 'l', litros: 'l',
  ml: 'ml', un: 'un', und: 'un', unid: 'un', unidade: 'un', pc: 'un', pca: 'un',
};

/** Normaliza unidade comercial de NF-e/cupom para siglas padronizadas do catálogo. */
export function normalizePurchaseUnit(raw: string): string {
  const clean = normalizeZoneName(raw).replace(/\./g, '');
  return UNIT_ALIASES[clean] ?? (clean.slice(0, 12) || 'un');
}

/** Extrai palavras-chave relevantes ignorando embalagens, medidas e preposições. */
export function extractIngredientKeywords(text: string): string[] {
  return normalizeZoneName(text)
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok) && !/^\d+(kg|g|gr|ml|lt|l|un)?$/.test(tok));
}

/** Busca ingrediente simples ativo em cascata: alias exato, palavras-chave (>=50%) ou null. */
export function findMatchingIngredient(
  activeSimple: Ingredient[],
  ean: string,
  code: string,
  description: string,
): { ingredient: Ingredient; status: 'auto' | 'suggested' } | null {
  const candidates = [ean, code, description].map((v) => normalizeZoneName(v)).filter(Boolean);
  const autoMatch = activeSimple.find((ing) =>
    (ing.supplierAliases ?? []).some((a) => candidates.includes(normalizeZoneName(a))),
  );
  if (autoMatch) return { ingredient: autoMatch, status: 'auto' };

  const words = new Set(extractIngredientKeywords(description));
  if (words.size === 0) return null;
  let best: { ingredient: Ingredient; score: number } | null = null;
  for (const ing of activeSimple) {
    const ingWords = extractIngredientKeywords(ing.name);
    if (ingWords.length === 0) continue;
    const hits = ingWords.filter((w) => words.has(w)).length;
    const score = hits / ingWords.length;
    if (hits >= 1 && score >= 0.5 && (!best || score > best.score)) best = { ingredient: ing, score };
  }
  return best ? { ingredient: best.ingredient, status: 'suggested' } : null;
}

/** Monta o item normalizado de nota já vinculado ao catálogo e com alias para memorização. */
export function buildMatchedPurchaseItem(
  activeSimple: Ingredient[],
  params: {
    ean?: string; code?: string; alias?: string; description: string;
    packageQuantity: number; packageUnit: string; totalPriceCents: number;
  },
): MatchedPurchaseItem {
  const ean = params.ean ?? '';
  const match = findMatchingIngredient(activeSimple, ean, params.code ?? '', params.description);
  const aliasSource = params.alias ?? (ean || params.description);
  return {
    ingredientId: match?.ingredient.id ?? '',
    ingredientName: match ? match.ingredient.name : sanitizeText(params.description, VALIDATION_LIMITS.ingredientNameMax),
    unit: match ? match.ingredient.unit : params.packageUnit,
    previousCostCents: match ? match.ingredient.costCents : null,
    isNew: !match,
    packageQuantity: params.packageQuantity,
    packageUnit: params.packageUnit,
    totalPriceCents: params.totalPriceCents,
    supplierAlias: sanitizeText(aliasSource, 120),
    xmlDescription: sanitizeText(params.description, 120),
    matchStatus: match?.status ?? 'unmatched',
  };
}
