import type { Ingredient } from '@/src/types/catalog';
import { buildMatchedPurchaseItem, normalizePurchaseUnit, type MatchedPurchaseItem } from './ingredientMatcher';
import { sanitizeText } from './validation';

export type ParseReceiptTextResult =
  | { ok: true; supplier: string; noteDate: string; items: MatchedPurchaseItem[] }
  | { ok: false; error: string };

const SKIP_SUPPLIER_RE = /(cnpj|cpf|\bie\b|\bsat\b|nf-?e|nfc-?e|danfe|extrato|cupom|emiss[aã]o|documento|chave|protocolo|consumidor|consulte|obrigado|http|www\.|\bcep\b|fone|tel\.|qtde?|vlr?\.?\s*|valor|subtotal|total|troco|pagamento|c[oó]digo|^\s*(?:r\.|rua|av\.?|avenida|al\.|alameda|rod\.?|estrada|pra[cç]a)\b)/i;
const IGNORE_LINE_RE = /^(?:qtd\.?\s*total|valor\s*(?:total|a\s*pagar)|subtotal|desconto|acr[eé]scimo|troco|dinheiro|cart[aã]o|pix|forma\s*de\s*pag|tributos|consumidor|consulte|chave|protocolo)/i;
const SIMPLE_LINE_RE = /^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(kg|kgs|quilos?|grs?|gramas?|g|lts?|litros?|l|ml|und|unid|unidade|un|pc|pca)\b\.?\s*(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*[.,]\d{2}|\d+[.,]\d{2})$/i;
const SEFAZ_TAG_RE = /(c[oó]digo\s*:|qtde?\.?\s*:|\bun\.?\s*:|vlr?\.?\s*unit\.?\s*:|vlr?\.?\s*total\s*:?)/i;
const ITEM_NEXT_RE = /^\(?\s*c[oó]digo\s*:|^qtde?\.?\s*:/i;
const MONEY_ONLY_RE = /^(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*[.,]\d{2}|\d+[.,]\d{2})$/i;
const parseDec = (s: string) => Number((s = s.trim().replace(/\s/g, '')).includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
const parseCents = (s: string) => { const n = parseDec(s); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null; };
function extractDate(text: string): string {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  return m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12 ? `${m[3]}-${m[2]}-${m[1]}` : '';
}
interface Pending { desc: string; code: string; qty: number | null; unit: string; unitCents: number | null; totalCents: number | null; }
const emptyPending = (): Pending => ({ desc: '', code: '', qty: null, unit: 'un', unitCents: null, totalCents: null });

/** Faz o parse puro de texto de cupom SEFAZ-SP/NFC-e/SAT ou lista simples no navegador. */
export function parseReceiptText(text: string, ingredients: Ingredient[]): ParseReceiptTextResult {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { ok: false, error: 'Cole o texto do cupom fiscal para importar.' };
  const active = ingredients.filter((i) => i.active && !i.isComposite);
  const items: MatchedPurchaseItem[] = [];
  let supplier = '', pending = emptyPending(), expectTotal = false;
  const flush = () => {
    const total = pending.totalCents ?? (pending.qty !== null && pending.unitCents !== null ? Math.round(pending.qty * pending.unitCents) : null);
    if (pending.qty === null || !pending.desc || total === null) return;
    items.push(buildMatchedPurchaseItem(active, {
      code: pending.code, alias: pending.code || pending.desc, description: pending.desc,
      packageQuantity: pending.qty > 0 ? pending.qty : 1, packageUnit: normalizePurchaseUnit(pending.unit), totalPriceCents: total,
    }));
    pending = emptyPending(); expectTotal = false;
  };
  for (let i = 0; i < lines.length && items.length < 60; i++) {
    const line = lines[i];
    const nextIsItem = ITEM_NEXT_RE.test(lines[i + 1] ?? '');
    if (!supplier && !items.length && !pending.desc && !nextIsItem && !SKIP_SUPPLIER_RE.test(line) && !SIMPLE_LINE_RE.test(line) && /[a-zA-ZÀ-ÿ]{3,}/.test(line)) {
      supplier = sanitizeText(line, 80); continue;
    }
    if (IGNORE_LINE_RE.test(line)) { flush(); continue; }
    if (expectTotal) {
      const m = line.match(MONEY_ONLY_RE);
      if (m) { pending.totalCents = parseCents(m[1]); flush(); continue; }
      expectTotal = false;
    }
    if (SEFAZ_TAG_RE.test(line)) {
      const codeM = line.match(/\(?\s*c[oó]digo\s*:\s*([^)\s]+)/i);
      const qtyM = line.match(/qtde?\.?\s*:\s*(\d+(?:[.,]\d+)?)/i);
      const unitM = line.match(/\bun\.?\s*:\s*([a-zA-Z]+)/i);
      const uValM = line.match(/vlr?\.?\s*unit\.?\s*:\s*(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*[.,]\d{2,4}|\d+[.,]\d{2,4})/i);
      const totM = line.match(/vlr?\.?\s*total\.?\s*:?\s*(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*[.,]\d{2}|\d+[.,]\d{2})/i);
      const prefix = line.split(/\(\s*c[oó]digo|qtde?\.?\s*:|\bun\.?\s*:|vlr?\.?\s*unit/i)[0]?.trim();
      if (codeM && pending.qty !== null) flush();
      if (prefix && !SKIP_SUPPLIER_RE.test(prefix) && /[a-zA-ZÀ-ÿ]{2,}/.test(prefix)) pending.desc = prefix;
      if (codeM) pending.code = codeM[1].trim();
      if (qtyM) { const q = parseDec(qtyM[1]); if (q > 0) pending.qty = q; }
      if (unitM) pending.unit = unitM[1].trim();
      if (uValM) pending.unitCents = parseCents(uValM[1]);
      if (totM) { pending.totalCents = parseCents(totM[1]); flush(); }
      else if (/vlr?\.?\s*total\.?\s*:?\s*$/i.test(line)) expectTotal = true;
      continue;
    }
    const simpleM = line.match(SIMPLE_LINE_RE);
    if (simpleM) {
      flush();
      const qty = parseDec(simpleM[2]), totalCents = parseCents(simpleM[4]);
      if (qty > 0 && totalCents !== null) items.push(buildMatchedPurchaseItem(active, {
        alias: simpleM[1].trim(), description: simpleM[1].trim(), packageQuantity: qty,
        packageUnit: normalizePurchaseUnit(simpleM[3]), totalPriceCents: totalCents,
      }));
      continue;
    }
    if (!SKIP_SUPPLIER_RE.test(line) && /[a-zA-ZÀ-ÿ]{2,}/.test(line)) {
      if (pending.qty !== null) flush();
      pending = { ...emptyPending(), desc: line };
    }
  }
  flush();
  return items.length ? { ok: true, supplier, noteDate: extractDate(text), items } : { ok: false, error: 'Nenhum item reconhecido no texto colado.' };
}
