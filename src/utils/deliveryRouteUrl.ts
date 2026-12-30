import type { DeliveryRegion, DeliveryZone } from '../types/catalog';
import type { Order } from '../types/order';
import { formatCents } from './currency';
import { PAYMENT_METHOD_LABELS } from './orderFormat';
import { isAppOrderChannel } from './orderMath';
import { areOppositeRegions, calculateRouteLegsMinutes, resolveZoneDeliveryMinutes } from './prepTimeMath';

export interface RouteStop {
  order: Order;
  formattedAddress: string;
  region?: DeliveryRegion;
  estimatedMinutes: number;
  /** Pagamento e valor (com troco) apenas para Dinheiro ou Cartão; vazio nos demais. */
  paymentSummary: string;
}

export interface DeliveryRoutePlan {
  orderedOrders: Order[];
  stops: RouteStop[];
  url: string;
  hasOppositeRegions: boolean;
  estimatedRouteMinutes: number;
  whatsappText: string;
}

export interface BuildDeliveryRouteParams {
  storeAddress: string;
  orders: Order[];
  zones?: DeliveryZone[];
  defaultDeliveryMinutes?: number;
  preserveOrder?: boolean;
}

const REGION_ORDER: Record<DeliveryRegion | 'sem_regiao', number> = { norte: 0, centro: 1, sem_regiao: 2, oeste: 3, sul: 4 };
const SEPARATOR = '------------------------------';
const normalizeKey = (value: string): string => value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const formatOrderAddress = (order: Order): string => {
  const { street, number, neighborhood, city, state } = order.address;
  const line = [street.trim(), number.trim()].filter(Boolean).join(', ');
  const cityState = [city?.trim(), state?.trim()].filter(Boolean).join(' - ');
  return [line, neighborhood.trim(), cityState].filter(Boolean).join(', ');
};

/** Exibe pagamento/valor (com troco) apenas para Dinheiro ou Cartão; omite em 99/iFood, Pix e A prazo. */
function formatRoutePaymentSummary(order: Order): string {
  if (isAppOrderChannel(order.channel) || isAppOrderChannel(order.paymentMethod)) return '';
  if (order.paymentMethod !== 'dinheiro' && order.paymentMethod !== 'cartao_credito' && order.paymentMethod !== 'cartao_debito') return '';
  const base = `${PAYMENT_METHOD_LABELS[order.paymentMethod]} — ${formatCents(order.totalCents)}`;
  return order.paymentMethod === 'dinheiro' && order.changeForCents !== null
    ? `${base} (troco para ${formatCents(order.changeForCents)} · levar ${formatCents(order.changeDueCents)})`
    : base;
}

/** Detecta se o conjunto de paradas combina regiões opostas conhecidas (ex.: norte e sul). */
function detectOppositeRegions(stops: RouteStop[]): boolean {
  const regions = stops.map((s) => s.region).filter((r): r is DeliveryRegion => r !== undefined);
  return regions.some((r, i) => regions.slice(i + 1).some((other) => areOppositeRegions(r, other)));
}

/** Monta o texto de rota para WhatsApp com previsão total e link do Google Maps no topo. */
function buildWhatsappText(stops: RouteStop[], url: string, hasOppositeRegions: boolean, estimatedRouteMinutes: number): string {
  if (stops.length === 0) return '';
  const header = hasOppositeRegions
    ? `Rota de entregas (~${estimatedRouteMinutes} min · atenção: regiões opostas na mesma saída):`
    : `Rota de entregas (~${estimatedRouteMinutes} min):`;
  const topLines = url ? [header, `Mapa: ${url}`] : [header];
  const blocks = stops.map((stop, idx) => {
    const label = stop.region ? ` [${stop.region}]` : '';
    const customer = stop.order.customerName.trim() || 'Cliente';
    const complement = stop.order.address.complement.trim();
    const addrLine = complement ? `${stop.formattedAddress} (${complement})` : stop.formattedAddress;
    const rows = [`${idx + 1}. #${stop.order.orderNumber} - ${customer}${label} (${stop.estimatedMinutes} min)`, `Endereço: ${addrLine}`];
    if (stop.order.notes.trim()) rows.push(`Obs: ${stop.order.notes.trim()}`);
    if (stop.paymentSummary) rows.push(`Pagamento: ${stop.paymentSummary}`);
    return rows.join('\n');
  });
  return `${topLines.join('\n')}\n\n${SEPARATOR}\n${blocks.join(`\n${SEPARATOR}\n`)}\n${SEPARATOR}`;
}

/** Filtra deliveries em saiu_para_entrega, ordena por região/tempo (ou preserva ordem manual) e gera URL e WhatsApp. */
export function buildDeliveryRoutePlan(params: BuildDeliveryRouteParams): DeliveryRoutePlan {
  const zoneMap = new Map((params.zones ?? []).map((zone) => [normalizeKey(zone.neighborhood), zone]));
  const settings = params.defaultDeliveryMinutes !== undefined ? { defaultDeliveryMinutes: params.defaultDeliveryMinutes } : undefined;
  const rawStops: RouteStop[] = params.orders
    .filter((order) => order.fulfillmentType === 'delivery' && order.status === 'saiu_para_entrega')
    .map((order) => {
      const zone = zoneMap.get(normalizeKey(order.address.neighborhood));
      return { order, formattedAddress: formatOrderAddress(order), region: zone?.region, estimatedMinutes: resolveZoneDeliveryMinutes(zone, settings), paymentSummary: formatRoutePaymentSummary(order) };
    });
  const stops = params.preserveOrder
    ? rawStops
    : [...rawStops].sort((a, b) => REGION_ORDER[a.region ?? 'sem_regiao'] - REGION_ORDER[b.region ?? 'sem_regiao'] || a.estimatedMinutes - b.estimatedMinutes || a.order.orderNumber.localeCompare(b.order.orderNumber));
  const segments = [params.storeAddress.trim(), ...stops.map((s) => s.formattedAddress)].filter(Boolean).map(encodeURIComponent);
  const url = stops.length > 0 && segments.length > 0 ? `https://www.google.com/maps/dir/${segments.join('/')}` : '';
  const hasOppositeRegions = detectOppositeRegions(stops);
  const estimatedRouteMinutes = calculateRouteLegsMinutes(stops.map((s) => ({ minutes: s.estimatedMinutes, region: s.region })));
  return { orderedOrders: stops.map((s) => s.order), stops, url, hasOppositeRegions, estimatedRouteMinutes, whatsappText: buildWhatsappText(stops, url, hasOppositeRegions, estimatedRouteMinutes) };
}
