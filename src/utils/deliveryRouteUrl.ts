import type { DeliveryRegion, DeliveryZone } from '../types/catalog';
import type { Order } from '../types/order';
import { buildGoogleMapsDirectionUrl, formatCourierPaymentSummary, formatFullMapsAddress } from './addressUtils';
import { areOppositeRegions, calculateRouteLegsMinutes, resolveZoneDeliveryMinutes } from './prepTimeMath';

export interface RouteStop {
  order: Order;
  formattedAddress: string;
  region?: DeliveryRegion;
  estimatedMinutes: number;
  /** Resumo de pagamento/cobrança para o motoboy (inclui app pago, a prazo, pix, cartão e dinheiro com troco). */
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

/** Detecta se o conjunto de paradas combina regiões opostas conhecidas (ex.: norte e sul). */
function detectOppositeRegions(stops: RouteStop[]): boolean {
  const regions = stops.map((s) => s.region).filter((r): r is DeliveryRegion => r !== undefined);
  return regions.some((r, i) => regions.slice(i + 1).some((other) => areOppositeRegions(r, other)));
}

/** Monta o texto de rota para WhatsApp com link geral, endereço completo acima de cada link e cobrança por parada. */
function buildWhatsappText(stops: RouteStop[], url: string, hasOppositeRegions: boolean, estimatedRouteMinutes: number): string {
  if (stops.length === 0) return '';
  const header = hasOppositeRegions
    ? `Rota de entregas (~${estimatedRouteMinutes} min · atenção: regiões opostas na mesma saída):`
    : `Rota de entregas (~${estimatedRouteMinutes} min):`;
  const topLines = url ? [header, `Mapa: ${url}`] : [header];
  const blocks = stops.map((stop, idx) => {
    const label = stop.region ? ` [${stop.region}]` : '';
    const customer = stop.order.customerName.trim() || 'Cliente';
    const complement = stop.order.address.complement.replace(/\s+/g, ' ').trim();
    const addrLine = complement ? `${stop.formattedAddress} (${complement})` : stop.formattedAddress;
    const stopUrl = buildGoogleMapsDirectionUrl(stop.order.address);
    const rows = [
      `${idx + 1}. #${stop.order.orderNumber} - ${customer}${label} (${stop.estimatedMinutes} min)`,
      `Endereço: ${addrLine}`,
      `Google Maps: ${stopUrl}`,
    ];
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
      return { order, formattedAddress: formatFullMapsAddress(order.address), region: zone?.region, estimatedMinutes: resolveZoneDeliveryMinutes(zone, settings), paymentSummary: formatCourierPaymentSummary(order) };
    });
  const stops = params.preserveOrder
    ? rawStops
    : [...rawStops].sort((a, b) => REGION_ORDER[a.region ?? 'sem_regiao'] - REGION_ORDER[b.region ?? 'sem_regiao'] || a.estimatedMinutes - b.estimatedMinutes || a.order.orderNumber.localeCompare(b.order.orderNumber));
  const storeSegment = params.storeAddress.replace(/\s+/g, ' ').trim();
  const segments = [storeSegment, ...stops.map((s) => s.formattedAddress)].filter(Boolean).map(encodeURIComponent);
  const url = stops.length > 0 && segments.length > 0 ? `https://www.google.com/maps/dir/${segments.join('/')}` : '';
  const hasOppositeRegions = detectOppositeRegions(stops);
  const estimatedRouteMinutes = calculateRouteLegsMinutes(stops.map((s) => ({ minutes: s.estimatedMinutes, region: s.region })));
  return { orderedOrders: stops.map((s) => s.order), stops, url, hasOppositeRegions, estimatedRouteMinutes, whatsappText: buildWhatsappText(stops, url, hasOppositeRegions, estimatedRouteMinutes) };
}
