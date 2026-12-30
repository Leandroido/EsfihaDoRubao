import type { DeliveryRegion, DeliveryZone, Product, ProductCategory } from '../types/catalog';
import type { StoreSettings } from '../types/settings';

export const DEFAULT_BASE_PREP_MINUTES = 10;
export const DEFAULT_KITCHEN_CAPACITY_PER_MIN = 2;
export const DEFAULT_DELIVERY_MINUTES = 15;
export const DEFAULT_QUEUE_RESET_GAP_MINUTES = 15;
export const EXTRA_STOP_MINUTES = 4;

type TimestampLike = string | number | null | undefined;
type PrepWeightInput = { prepWeight?: number; category?: ProductCategory; priceCents?: number; unitPriceCents?: number; isGift?: boolean };
export type QueueOrderInput = {
  status: string;
  createdAt?: TimestampLike;
  items: ReadonlyArray<{ productId: string; quantity: number; unitPriceCents?: number; isGift?: boolean }>;
};
export interface DeliveryStopTiming { minutes: number; region?: DeliveryRegion; }

const isPositive = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const nonNeg = (v: number | undefined, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);
const toMs = (v: TimestampLike): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : (typeof v === 'string' && v.trim() && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null));

/** Retorna o peso de preparo do produto; usa 0 para bebida/brinde e 1 nos demais quando ausente. */
export function resolveProductPrepWeight(item: PrepWeightInput): number {
  if (typeof item.prepWeight === 'number' && Number.isFinite(item.prepWeight) && item.prepWeight >= 0) return item.prepWeight;
  const price = item.unitPriceCents ?? item.priceCents;
  return item.isGift === true || item.category === 'bebida' || price === 0 ? 0 : 1;
}

/** Retorna o tempo de entrega do bairro usando o padrão da loja quando não configurado. */
export function resolveZoneDeliveryMinutes(zone?: Pick<DeliveryZone, 'estimatedDeliveryMinutes'> | null, settings?: Pick<StoreSettings, 'defaultDeliveryMinutes'> | null): number {
  return isPositive(zone?.estimatedDeliveryMinutes) ? zone.estimatedDeliveryMinutes : (isPositive(settings?.defaultDeliveryMinutes) ? settings.defaultDeliveryMinutes : DEFAULT_DELIVERY_MINUTES);
}

/** Indica se duas regiões conhecidas são opostas (norte e sul); regiões vazias retornam false. */
export function areOppositeRegions(a?: DeliveryRegion, b?: DeliveryRegion): boolean {
  return Boolean(a && b && ((a === 'norte' && b === 'sul') || (a === 'sul' && b === 'norte')));
}

/** Calcula o tempo estimado de preparo considerando fila atual e capacidade por minuto. */
export function calculatePrepTimeMinutes(queueLoad: number, newOrderLoad: number, settings?: Pick<StoreSettings, 'basePrepMinutes' | 'kitchenCapacityPerMin' | 'queueResetGapMinutes'> | null): number {
  const base = nonNeg(settings?.basePrepMinutes, DEFAULT_BASE_PREP_MINUTES);
  const capacity = isPositive(settings?.kitchenCapacityPerMin) ? settings.kitchenCapacityPerMin : DEFAULT_KITCHEN_CAPACITY_PER_MIN;
  return base + Math.ceil((nonNeg(queueLoad) + nonNeg(newOrderLoad)) / capacity);
}

/** Calcula o tempo estimado de preparo acumulando pedidos em lote e descartando cargas de lotes anteriores. */
export function calculateQueuePrepMinutes(
  orders: readonly QueueOrderInput[],
  products: ReadonlyArray<Pick<Product, 'id' | 'prepWeight' | 'category' | 'priceCents'>>,
  settings?: Pick<StoreSettings, 'basePrepMinutes' | 'kitchenCapacityPerMin' | 'queueResetGapMinutes'> | null,
  newOrderLoad = 0,
  now: TimestampLike = Date.now(),
): number {
  const inPrep = orders.filter((o) => o.status === 'em_preparo');
  if (inPrep.length === 0 && newOrderLoad <= 0) return 0;
  const gapMs = (isPositive(settings?.queueResetGapMinutes) ? settings.queueResetGapMinutes : DEFAULT_QUEUE_RESET_GAP_MINUTES) * 60000;
  const sorted = [...inPrep].sort((a, b) => (toMs(a.createdAt) ?? 0) - (toMs(b.createdAt) ?? 0));
  let batchLoad = 0;
  let lastMs: number | null = null;
  for (const o of sorted) {
    const ms = toMs(o.createdAt);
    if (lastMs !== null && ms !== null && ms - lastMs > gapMs) batchLoad = 0;
    batchLoad += o.items.reduce((acc, it) => acc + resolveProductPrepWeight(products.find((p) => p.id === it.productId) ?? it) * it.quantity, 0);
    if (ms !== null) lastMs = ms;
  }
  const nowMs = toMs(now) ?? Date.now();
  if (newOrderLoad > 0 && lastMs !== null && nowMs - lastMs > gapMs) batchLoad = 0;
  return calculatePrepTimeMinutes(batchLoad, newOrderLoad, settings);
}

/** Calcula o tempo de trajeto para múltiplas paradas do mesmo motoboy. */
export function calculateRouteLegsMinutes(stops: DeliveryStopTiming[]): number {
  if (stops.length === 0) return 0;
  let total = nonNeg(stops[0].minutes);
  const seen: DeliveryRegion[] = stops[0].region ? [stops[0].region] : [];
  for (let i = 1; i < stops.length; i++) {
    const min = nonNeg(stops[i].minutes);
    const reg = stops[i].region;
    const isOpposite = reg !== undefined && seen.some((s) => areOppositeRegions(s, reg));
    total = isOpposite ? total + min : Math.max(total, min) + EXTRA_STOP_MINUTES;
    if (reg) seen.push(reg);
  }
  return total;
}

/** Calcula a previsão total de entrega considerando preparo, paradas e retorno do motoboy único. */
export function calculateDeliveryEtaMinutes(params: { prepMinutes: number; stops: DeliveryStopTiming[]; courierReturnMinutes?: number }): number {
  return Math.max(nonNeg(params.prepMinutes), nonNeg(params.courierReturnMinutes)) + calculateRouteLegsMinutes(params.stops);
}

/** Calcula a duração real em minutos inteiros entre dois timestamps (ISO ou epoch ms). */
export function calculateDurationMinutes(start: TimestampLike, end: TimestampLike): number | null {
  const startMs = toMs(start);
  const endMs = toMs(end);
  return (startMs === null || endMs === null || endMs < startMs) ? null : Math.round((endMs - startMs) / 60000);
}
