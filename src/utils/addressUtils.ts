import type { OrderAddress, OrderChannel, PaymentMethod } from '@/src/types/order';
import { formatCents } from './currency';
import { ORDER_CHANNEL_LABELS, PAYMENT_METHOD_LABELS } from './orderFormat';

const collapseSpaces = (value: string | undefined): string => (value ?? '').replace(/\s+/g, ' ').trim();

/** Cidade padrão utilizada nas buscas e rotas quando não informada no pedido. */
export const DEFAULT_CITY = collapseSpaces(import.meta.env.VITE_DEFAULT_CITY as string | undefined) || 'Caraguatatuba';

/** UF padrão utilizada nas buscas e rotas quando não informada no pedido. */
export const DEFAULT_STATE = collapseSpaces(import.meta.env.VITE_DEFAULT_STATE as string | undefined) || 'SP';

/** Remove qualquer caractere não numérico do CEP e limita a 8 dígitos. */
export function normalizeCep(value: string): string {
  return value.replace(/\D/g, '').slice(0, 8);
}

/** Formata dígitos de CEP no padrão brasileiro 00000-000. */
export function formatCep(value: string): string {
  const digits = normalizeCep(value);
  return digits.length <= 5 ? digits : `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/** Padroniza o endereço completo como "Rua, Número - Bairro, Cidade - UF" (sem espaços duplicados). */
export function formatFullMapsAddress(address: OrderAddress): string {
  const streetPart = [collapseSpaces(address.street), collapseSpaces(address.number)].filter(Boolean).join(', ');
  const neighborhood = collapseSpaces(address.neighborhood);
  const city = collapseSpaces(address.city) || DEFAULT_CITY;
  const state = collapseSpaces(address.state) || DEFAULT_STATE;
  const head = [streetPart, neighborhood].filter(Boolean).join(' - ');
  const cityState = [city, state].filter(Boolean).join(' - ');
  return [head, cityState].filter(Boolean).join(', ');
}

/** Monta a URL gratuita do Google Maps com o endereço completo padronizado e codificado. */
export function buildGoogleMapsDirectionUrl(address: OrderAddress): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatFullMapsAddress(address))}`;
}

/** Dados de pagamento exibidos no resumo enviado ao motoboy. */
export interface CourierPaymentDetails {
  channel?: OrderChannel; paymentMethod?: PaymentMethod;
  totalCents?: number; appCustomerPaidCents?: number;
  changeForCents?: number | null; changeDueCents?: number;
}

/** Dados opcionais do pedido incluídos no texto compartilhado com o entregador. */
export interface RouteShareDetails extends CourierPaymentDetails { customerName?: string; notes?: string; }

/** Formata a linha de pagamento/cobrança para o motoboy diferenciando app pago, app em dinheiro, loja em dinheiro com troco e a prazo. */
export function formatCourierPaymentSummary(details: CourierPaymentDetails): string {
  const appChannel = details.channel === '99' || details.channel === 'ifood'
    ? details.channel
    : (details.paymentMethod === '99' || details.paymentMethod === 'ifood' ? details.paymentMethod : null);
  const hasChange = typeof details.changeForCents === 'number' && details.changeForCents > 0
    && typeof details.changeDueCents === 'number' && details.changeDueCents > 0;
  const changeSuffix = hasChange ? ` (Troco p/ ${formatCents(details.changeForCents!)} -> levar ${formatCents(details.changeDueCents!)})` : '';
  if (appChannel) {
    if (details.paymentMethod !== 'dinheiro') return `${ORDER_CHANNEL_LABELS[appChannel]} — Pago pelo app (Não cobrar na entrega)`;
    const cashAmount = typeof details.appCustomerPaidCents === 'number' && Number.isFinite(details.appCustomerPaidCents)
      ? details.appCustomerPaidCents : details.totalCents;
    const cashStr = typeof cashAmount === 'number' && Number.isFinite(cashAmount) ? `: ${formatCents(cashAmount)}` : '';
    return `${ORDER_CHANNEL_LABELS[appChannel]} — Cobrar em DINHEIRO${cashStr}${changeSuffix}`;
  }
  if (!details.paymentMethod) return '';
  const label = PAYMENT_METHOD_LABELS[details.paymentMethod];
  const hasTotal = typeof details.totalCents === 'number' && Number.isFinite(details.totalCents);
  if (!hasTotal) return details.paymentMethod === 'a_prazo' ? `${label} (Não cobrar na entrega)` : label;
  const totalStr = formatCents(details.totalCents!);
  if (details.paymentMethod === 'a_prazo') return `${label} — ${totalStr} (Não cobrar na entrega)`;
  if (details.paymentMethod === 'dinheiro') return `${label} — Cobrar ${totalStr}${changeSuffix}`;
  return `${label} — Cobrar ${totalStr}`;
}

/** Monta texto pronto para o entregador com pagamento, endereço completo logo acima do link e observações. */
export function buildRouteShareText(address: OrderAddress, details?: string | RouteShareDetails): string {
  const opts: RouteShareDetails = typeof details === 'string' ? { notes: details } : (details ?? {});
  const customerName = collapseSpaces(opts.customerName);
  const paymentSummary = formatCourierPaymentSummary(opts);
  const fullAddress = formatFullMapsAddress(address);
  const complement = collapseSpaces(address.complement);
  const addressDisplay = complement ? `${fullAddress} (${complement})` : fullAddress;
  const cleanNotes = collapseSpaces(opts.notes);
  const shouldShowNotes = Boolean(cleanNotes) && cleanNotes.toLowerCase() !== complement.toLowerCase();
  const mapsUrl = buildGoogleMapsDirectionUrl(address);

  const infoLines = [
    ...(customerName ? [`Nome: ${customerName}`] : []),
    ...(paymentSummary ? [`Pagamento: ${paymentSummary}`] : []),
    ...(shouldShowNotes ? [`Obs: ${cleanNotes}`] : []),
  ];
  const mapBlock = addressDisplay ? `Endereço: ${addressDisplay}\nGoogle Maps:\n${mapsUrl}` : `Google Maps:\n${mapsUrl}`;
  return [...(infoLines.length > 0 ? [infoLines.join('\n')] : []), mapBlock].join('\n\n');
}
