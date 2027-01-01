import type { Ingredient, IngredientUnit } from '@/src/types/catalog';
import { getLocalDateIso } from './date';
import { sanitizeText, VALIDATION_LIMITS } from './validation';
import { normalizeZoneName } from './zoneLookup';

export type NfeMatchStatus = 'auto' | 'suggested' | 'unmatched';

/** Item extraído de um XML de NF-e com vínculo em cascata ao catálogo de ingredientes. */
export interface ParsedNfeItem {
  ingredientId: string; ingredientName: string; unit: IngredientUnit;
  previousCostCents: number | null; isNew: boolean; packageQuantity: number;
  packageUnit: IngredientUnit; totalPriceCents: number; supplierAlias: string;
  xmlDescription: string; matchStatus: NfeMatchStatus;
}

export type ParseNfeResult =
  | { ok: true; supplier: string; noteDate: string; items: ParsedNfeItem[] }
  | { ok: false; error: string };

const STOPWORDS = new Set(['pct', 'fd', 'cx', 'kg', 'gr', 'g', 'ml', 'lt', 'l', 'un', 'und', 'pc', 'sc', 'emb', 'de', 'da', 'do', 'dos', 'das', 'com', 'em', 'para', 'sem', 'e', 'c']);
const UNIT_ALIASES: Record<string, string> = {
  kg: 'kg', kgs: 'kg', quilo: 'kg', quilos: 'kg', g: 'g', gr: 'g', grs: 'g', grama: 'g', gramas: 'g',
  l: 'l', lt: 'l', lts: 'l', litro: 'l', litros: 'l', ml: 'ml', un: 'un', und: 'un', unid: 'un', unidade: 'un', pc: 'un', pca: 'un',
};

function tagText(root: Element | Document, tag: string): string {
  const el = root.getElementsByTagName(tag)[0] ?? root.getElementsByTagNameNS('*', tag)[0];
  return el?.textContent?.trim() ?? '';
}

/** Normaliza unidade comercial da NF-e para siglas do catálogo. */
export function normalizeNfeUnit(raw: string): string {
  const clean = normalizeZoneName(raw).replace(/\./g, '');
  return UNIT_ALIASES[clean] ?? (clean.slice(0, 12) || 'un');
}

/** Extrai palavras-chave relevantes ignorando embalagens, medidas e preposições. */
export function extractIngredientKeywords(text: string): string[] {
  return normalizeZoneName(text).split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok) && !/^\d+(kg|g|gr|ml|lt|l|un)?$/.test(tok));
}

function findMatchingIngredient(activeSimple: Ingredient[], ean: string, cProd: string, xProd: string) {
  const candidates = [ean, cProd, xProd].map((v) => normalizeZoneName(v)).filter(Boolean);
  const autoMatch = activeSimple.find((ing) => (ing.supplierAliases ?? []).some((a) => candidates.includes(normalizeZoneName(a))));
  if (autoMatch) return { ingredient: autoMatch, status: 'auto' as const };
  const xmlWords = new Set(extractIngredientKeywords(xProd));
  if (xmlWords.size === 0) return null;
  let best: { ingredient: Ingredient; score: number } | null = null;
  for (const ing of activeSimple) {
    const ingWords = extractIngredientKeywords(ing.name);
    if (ingWords.length === 0) continue;
    const hits = ingWords.filter((w) => xmlWords.has(w)).length;
    const score = hits / ingWords.length;
    if (hits >= 1 && score >= 0.5 && (!best || score > best.score)) best = { ingredient: ing, score };
  }
  return best ? { ingredient: best.ingredient, status: 'suggested' as const } : null;
}

/** Faz o parse puro de um XML de NF-e no navegador e realiza o vínculo automático em cascata. */
export function parseNfeXml(xmlText: string, ingredients: Ingredient[]): ParseNfeResult {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) return { ok: false, error: 'Arquivo XML inválido ou corrompido.' };
  const emitEl = doc.getElementsByTagName('emit')[0] ?? doc.getElementsByTagNameNS('*', 'emit')[0];
  const ideEl = doc.getElementsByTagName('ide')[0] ?? doc.getElementsByTagNameNS('*', 'ide')[0];
  const detList = doc.getElementsByTagName('det');
  const detEls = detList.length > 0 ? Array.from(detList) : Array.from(doc.getElementsByTagNameNS('*', 'det'));
  if (detEls.length === 0) return { ok: false, error: 'Nenhum item encontrado no XML da NF-e.' };
  const supplier = sanitizeText(emitEl ? tagText(emitEl, 'xNome') : tagText(doc, 'xNome'), 80);
  const rawDate = ideEl ? (tagText(ideEl, 'dhEmi') || tagText(ideEl, 'dEmi')) : '';
  const noteDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : getLocalDateIso();
  const activeSimple = ingredients.filter((i) => i.active && !i.isComposite);
  const items: ParsedNfeItem[] = detEls.slice(0, 60).map((det) => {
    const rawEan = tagText(det, 'cEAN');
    const ean = rawEan && !/^sem\s*gtin$/i.test(rawEan) ? rawEan : '';
    const xProd = tagText(det, 'xProd') || 'Item sem descrição';
    const rawQty = Number(tagText(det, 'qCom').replace(',', '.'));
    const packageQuantity = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    const packageUnit = normalizeNfeUnit(tagText(det, 'uCom'));
    const rawTotal = Number(tagText(det, 'vProd').replace(',', '.'));
    const totalPriceCents = Number.isFinite(rawTotal) && rawTotal >= 0 ? Math.round(rawTotal * 100) : 0;
    const match = findMatchingIngredient(activeSimple, ean, tagText(det, 'cProd'), xProd);
    return {
      ingredientId: match?.ingredient.id ?? '', isNew: !match, packageQuantity, packageUnit, totalPriceCents,
      ingredientName: match ? match.ingredient.name : sanitizeText(xProd, VALIDATION_LIMITS.ingredientNameMax),
      unit: match ? match.ingredient.unit : packageUnit, previousCostCents: match ? match.ingredient.costCents : null,
      supplierAlias: sanitizeText(ean || xProd, 120), xmlDescription: sanitizeText(xProd, 120),
      matchStatus: match?.status ?? 'unmatched',
    };
  });
  return { ok: true, supplier, noteDate, items };
}
