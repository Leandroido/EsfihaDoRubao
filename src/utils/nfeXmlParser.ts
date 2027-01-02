import type { Ingredient } from '@/src/types/catalog';
import { getLocalDateIso } from './date';
import {
  buildMatchedPurchaseItem,
  extractIngredientKeywords,
  normalizePurchaseUnit,
  type IngredientMatchStatus,
  type MatchedPurchaseItem,
} from './ingredientMatcher';
import { sanitizeText } from './validation';

export type NfeMatchStatus = IngredientMatchStatus;
/** Item extraído de um XML de NF-e com vínculo em cascata ao catálogo de ingredientes. */
export type ParsedNfeItem = MatchedPurchaseItem;

export type ParseNfeResult =
  | { ok: true; supplier: string; noteDate: string; items: ParsedNfeItem[] }
  | { ok: false; error: string };

export { extractIngredientKeywords };
/** Normaliza unidade comercial da NF-e para siglas do catálogo. */
export const normalizeNfeUnit = normalizePurchaseUnit;

function tagText(root: Element | Document, tag: string): string {
  const el = root.getElementsByTagName(tag)[0] ?? root.getElementsByTagNameNS('*', tag)[0];
  return el?.textContent?.trim() ?? '';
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
    const description = tagText(det, 'xProd') || 'Item sem descrição';
    const rawQty = Number(tagText(det, 'qCom').replace(',', '.'));
    const packageQuantity = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    const packageUnit = normalizePurchaseUnit(tagText(det, 'uCom'));
    const rawTotal = Number(tagText(det, 'vProd').replace(',', '.'));
    const totalPriceCents = Number.isFinite(rawTotal) && rawTotal >= 0 ? Math.round(rawTotal * 100) : 0;
    return buildMatchedPurchaseItem(activeSimple, {
      ean, code: tagText(det, 'cProd'), description, packageQuantity, packageUnit, totalPriceCents,
    });
  });
  return { ok: true, supplier, noteDate, items };
}
