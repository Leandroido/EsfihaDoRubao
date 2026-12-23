import { int, num, str, validDate, validId, validUnit } from './backupOrderSanitizer';

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const CATEGORIES = ['esfiha_salgada', 'esfiha_doce', 'bebida', 'combo', 'outros'];

function cleanProductIngredients(raw: unknown): Record<string, unknown>[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 40).filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object')).map((i) => ({
    ingredientId: str(i.ingredientId, 128), ingredientName: str(i.ingredientName, 80) || 'Item',
    unit: validUnit(i.unit), quantity: num(i.quantity),
    unitCostCents: int(i.unitCostCents), totalCostCents: int(i.totalCostCents, 0, 10_000_000),
  }));
}

/** Sanitiza documento de ingrediente conforme whitelist de firestore.rules. */
export function sanitizeIngredientRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  const name = str(r.name, 80);
  if (name.length < 2) return null;
  const out: Record<string, unknown> = { name, unit: validUnit(r.unit), costCents: int(r.costCents), active: Boolean(r.active ?? true), ownerId };
  const comps = cleanProductIngredients(r.components);
  if (r.isComposite && comps.length > 0) {
    out.isComposite = true; out.yieldQuantity = num(r.yieldQuantity); out.components = comps;
  } else if (comps.length > 0) {
    out.components = comps;
  }
  return out;
}

/** Sanitiza documento de produto conforme whitelist de firestore.rules. */
export function sanitizeProductRecord(r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  const name = str(r.name, 80);
  const priceCents = int(r.priceCents, 0, 1_000_000);
  if (name.length < 2 || priceCents <= 0) return null;
  const category = typeof r.category === 'string' && CATEGORIES.includes(r.category) ? r.category : 'outros';
  const code = str(r.code, 20).toUpperCase();
  const out: Record<string, unknown> = { ...(code ? { code } : {}), name, category, priceCents, active: Boolean(r.active ?? true), unavailable: Boolean(r.unavailable ?? false), ownerId };
  if (r.costCents === null || typeof r.costCents === 'number') out.costCents = r.costCents === null ? null : int(r.costCents, 0, 10_000_000);
  const ingredients = cleanProductIngredients(r.ingredients);
  if (ingredients.length > 0) out.ingredients = ingredients;
  const comps = Array.isArray(r.components) ? r.components.slice(0, 40).filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object' && validId(c.productId))).map((c) => ({
    productId: String(c.productId), productName: str(c.productName, 80) || 'Produto', quantity: num(c.quantity, 999),
    unitCostCents: int(c.unitCostCents), totalCostCents: int(c.totalCostCents, 0, 10_000_000),
  })) : [];
  if (r.isComposite && comps.length > 0) { out.isComposite = true; out.components = comps; }
  return out;
}

/** Sanitiza unidade, conversão, zona, nota, histórico, settings ou usuário convidado. */
export function sanitizeSimpleRecord(col: string, r: Record<string, unknown>, ownerId: string): Record<string, unknown> | null {
  if (col === 'measurementUnits') {
    const code = validUnit(r.code); const name = str(r.name, 40);
    return name ? { code, name, active: Boolean(r.active ?? true), ownerId } : null;
  }
  if (col === 'unitConversions') {
    const fromUnit = validUnit(r.fromUnit); const toUnit = validUnit(r.toUnit);
    return fromUnit !== toUnit ? { fromUnit, toUnit, factor: num(r.factor, 1_000_000), active: Boolean(r.active ?? true), ownerId } : null;
  }
  if (col === 'deliveryZones') {
    const neighborhood = str(r.neighborhood, 80);
    return neighborhood.length >= 2 ? { neighborhood, feeCents: int(r.feeCents), active: Boolean(r.active ?? true), ownerId } : null;
  }
  if (col === 'purchaseNotes') {
    const items = Array.isArray(r.items) ? r.items.slice(0, 60).filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object' && validId(i.ingredientId))).map((i) => ({
      ingredientId: String(i.ingredientId), ingredientName: str(i.ingredientName, 80) || 'Ingrediente', unit: validUnit(i.unit),
      previousCostCents: typeof i.previousCostCents === 'number' ? int(i.previousCostCents) : null, newCostCents: int(i.newCostCents), isNew: Boolean(i.isNew),
    })) : [];
    return items.length > 0 ? { noteDate: validDate(r.noteDate), supplier: str(r.supplier, 80), notes: str(r.notes, 200), items, itemsCount: items.length, ownerId } : null;
  }
  if (col === 'ingredientPriceHistory') {
    if (!validId(r.ingredientId)) return null;
    const source = r.source === 'manual' ? 'manual' : 'nota_compra';
    return {
      ingredientId: String(r.ingredientId), ingredientName: str(r.ingredientName, 80) || 'Ingrediente', unit: validUnit(r.unit),
      previousCostCents: typeof r.previousCostCents === 'number' ? int(r.previousCostCents) : null, newCostCents: int(r.newCostCents),
      source, noteId: validId(r.noteId) ? String(r.noteId) : null, supplier: str(r.supplier, 80), noteDate: validDate(r.noteDate), ownerId,
    };
  }
  if (col === 'invitedUsers') {
    const email = str(r.email, 120).toLowerCase(); const name = str(r.name, 80);
    if (!EMAIL_REGEX.test(email) || name.length < 2) return null;
    return { email, name, role: r.role === 'admin' ? 'admin' : 'atendente', active: Boolean(r.active ?? true), isPrimaryOwner: false, invitedBy: ownerId };
  }
  if (col === 'storeSettings') {
    return { pixKey: str(r.pixKey, 120), pixMerchantName: str(r.pixMerchantName, 25), pixMerchantCity: str(r.pixMerchantCity, 15), updatedBy: ownerId };
  }
  return null;
}
