import { calculateAppSaleTotalCents } from './orderMath';
import { sanitizeText } from './validation';

const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const UNIT_REGEX = /^[a-zA-Z0-9_-]{1,12}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PAYMENTS = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo', '99', 'ifood'];
const CHANNELS = ['loja', '99', 'ifood'];
const STATUSES = ['em_preparo', 'saiu_para_entrega', 'concluido', 'cancelado'];

export const str = (v: unknown, max: number): string => sanitizeText(typeof v === 'string' ? v : '', max);
export const int = (v: unknown, min = 0, max = 1_000_000): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : min;
export const num = (v: unknown, max = 100_000): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, v) : 1;
export const validId = (id: unknown): id is string => typeof id === 'string' && ID_REGEX.test(id);
export const validUnit = (u: unknown): string => (typeof u === 'string' && UNIT_REGEX.test(u) ? u : 'un');
export const validDate = (d: unknown): string => (typeof d === 'string' && DATE_REGEX.test(d) ? d : '2026-01-01');

export interface SanitizedOrderBackup {
  payload: Record<string, unknown>;
  targetStatus: string;
  motoboy?: { motoboyExpenseTypeId: string | null; motoboyName: string | null };
  completedAtIso?: string;
}

/** Sanitiza pedido mantendo apenas campos permitidos nas regras (status inicial em_preparo). */
export function sanitizeOrderRecord(
  r: Record<string, unknown>,
  ownerId: string,
): SanitizedOrderBackup | null {
  const items = Array.isArray(r.items)
    ? r.items.slice(0, 40).filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object')).map((i) => ({
        productId: str(i.productId, 128), productName: str(i.productName, 80) || 'Item', unitPriceCents: int(i.unitPriceCents),
        quantity: int(i.quantity, 1, 999), notes: str(i.notes, 120), ...(typeof i.isGift === 'boolean' ? { isGift: i.isGift } : {}),
      }))
    : [];
  if (items.length === 0) return null;
  const fulfillmentType = r.fulfillmentType === 'retirada' ? 'retirada' : 'delivery';
  const rawAddr = (r.address && typeof r.address === 'object' ? r.address : {}) as Record<string, unknown>;
  const address: Record<string, unknown> = {
    street: str(rawAddr.street, 120) || (fulfillmentType === 'delivery' ? 'N/I' : ''),
    number: str(rawAddr.number, 20) || (fulfillmentType === 'delivery' ? 'S/N' : ''),
    neighborhood: str(rawAddr.neighborhood, 80) || (fulfillmentType === 'delivery' ? 'Centro' : ''),
    complement: str(rawAddr.complement, 120),
    ...(typeof rawAddr.cep === 'string' && rawAddr.cep.trim() ? { cep: str(rawAddr.cep, 9) } : {}),
    ...(typeof rawAddr.city === 'string' && rawAddr.city.trim() ? { city: str(rawAddr.city, 80) } : {}),
    ...(typeof rawAddr.state === 'string' && rawAddr.state.trim() ? { state: str(rawAddr.state, 2) } : {}),
  };
  const subtotalCents = items.reduce((acc, item) => acc + Number(item.unitPriceCents) * Number(item.quantity), 0);
  const deliveryFeeCents = fulfillmentType === 'retirada' ? 0 : int(r.deliveryFeeCents);
  const channel = typeof r.channel === 'string' && CHANNELS.includes(r.channel) ? r.channel : undefined;
  const isApp = channel === '99' || channel === 'ifood';
  const gross = subtotalCents + deliveryFeeCents;
  const rawProfit = typeof r.appNetProfitCents === 'number' && Number.isFinite(r.appNetProfitCents) && r.appNetProfitCents >= 0 ? int(r.appNetProfitCents, 0, 10_000_000) : undefined;
  const appNetProfitCents = isApp ? (rawProfit ?? Math.max(0, gross - Math.min(gross, int(r.discountCents)))) : rawProfit;
  const appCustomerPaidCents = isApp && typeof r.appCustomerPaidCents === 'number' && Number.isFinite(r.appCustomerPaidCents) && r.appCustomerPaidCents >= 0 ? int(r.appCustomerPaidCents, 0, 10_000_000) : undefined;
  const totalCents = isApp && appNetProfitCents !== undefined ? calculateAppSaleTotalCents(appNetProfitCents) : Math.max(0, gross - Math.min(gross, int(r.discountCents)));
  const discountCents = isApp && appNetProfitCents !== undefined ? gross - totalCents : Math.min(gross, int(r.discountCents));
  const isAppCash = isApp && r.paymentMethod === 'dinheiro' && appCustomerPaidCents !== undefined && appCustomerPaidCents > 0;
  const paymentMethod = isApp ? (isAppCash ? 'dinheiro' : channel) : (typeof r.paymentMethod === 'string' && PAYMENTS.includes(r.paymentMethod) && r.paymentMethod !== '99' && r.paymentMethod !== 'ifood' ? r.paymentMethod : 'pix');
  const changeBase = isAppCash ? appCustomerPaidCents! : totalCents;
  const rawChange = paymentMethod === 'dinheiro' && typeof r.changeForCents === 'number' && r.changeForCents >= changeBase ? int(r.changeForCents, changeBase, 10_000_000) : null;
  const targetStatus = typeof r.status === 'string' && STATUSES.includes(r.status) ? r.status : 'em_preparo';
  const motoboyId = validId(r.motoboyExpenseTypeId) ? r.motoboyExpenseTypeId : null;
  const motoboyName = str(r.motoboyName, 80) || null;
  const motoboy = targetStatus !== 'cancelado' && fulfillmentType === 'delivery' && (motoboyId || motoboyName) ? { motoboyExpenseTypeId: motoboyId, motoboyName } : undefined;
  const completedMs = targetStatus === 'concluido' && typeof r.completedAt === 'string' ? Date.parse(r.completedAt) : NaN;
  const completedAtIso = Number.isNaN(completedMs) ? undefined : new Date(completedMs).toISOString();
  const rawPkgList = Array.isArray(r.packagingBreakdown)
    ? r.packagingBreakdown.slice(0, 40).filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object' && validId(p.ruleId))).map((p) => ({
        ruleId: String(p.ruleId), category: typeof p.category === 'string' && ['esfiha_salgada', 'esfiha_doce', 'bebida', 'combo', 'outros'].includes(p.category) ? p.category : 'outros',
        name: str(p.name, 80) || 'Embalagem', maxUnits: int(p.maxUnits, 1, 10_000), quantity: int(p.quantity, 1, 10_000),
        unitCostCents: int(p.unitCostCents, 0, 1_000_000), totalCostCents: int(p.totalCostCents, 0, 10_000_000),
      }))
    : undefined;
  const packagingCostCents = typeof r.packagingCostCents === 'number' && Number.isFinite(r.packagingCostCents) && r.packagingCostCents >= 0 ? int(r.packagingCostCents, 0, 10_000_000) : undefined;
  return {
    targetStatus,
    ...(motoboy ? { motoboy } : {}),
    ...(completedAtIso ? { completedAtIso } : {}),
    payload: {
      orderNumber: str(r.orderNumber, 20) || 'IMPORT', operationDate: validDate(r.operationDate), status: 'em_preparo',
      ...(channel ? { channel } : {}), fulfillmentType, items,
      customerName: str(r.customerName, 80), customerPhone: str(r.customerPhone, 30), address,
      subtotalCents, deliveryFeeCents, ...(discountCents !== 0 ? { discountCents } : {}),
      ...(appNetProfitCents !== undefined ? { appNetProfitCents } : {}),
      ...(appCustomerPaidCents !== undefined ? { appCustomerPaidCents } : {}),
      ...(packagingCostCents !== undefined ? { packagingCostCents } : {}),
      ...(rawPkgList !== undefined ? { packagingBreakdown: rawPkgList } : {}),
      totalCents, paymentMethod,
      ...(paymentMethod === 'a_prazo' ? { creditPaid: Boolean(r.creditPaid), creditPaidAt: null, creditSettledMethod: null } : {}),
      changeForCents: rawChange, changeDueCents: rawChange === null ? 0 : rawChange - changeBase, notes: str(r.notes, 300), ownerId,
    },
  };
}
