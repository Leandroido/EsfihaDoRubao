import type { OrderAddress, PaymentMethod } from '@/src/types/order';
import { PAYMENT_METHOD_LABELS } from './orderFormat';

/** Cidade padrão utilizada nas buscas e rotas quando não informada no pedido. */
export const DEFAULT_CITY = (import.meta.env.VITE_DEFAULT_CITY as string | undefined)?.trim() || 'Caraguatatuba';

/** UF padrão utilizada nas buscas e rotas quando não informada no pedido. */
export const DEFAULT_STATE = (import.meta.env.VITE_DEFAULT_STATE as string | undefined)?.trim() || 'SP';

/**
 * Remove qualquer caractere não numérico do CEP e limita a 8 dígitos.
 */
export function normalizeCep(value: string): string {
  return value.replace(/\D/g, '').slice(0, 8);
}

/**
 * Formata dígitos de CEP no padrão brasileiro 00000-000.
 */
export function formatCep(value: string): string {
  const digits = normalizeCep(value);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/** Monta o texto completo do endereço para busca gratuita em aplicativos de mapa. */
function buildFullAddressQuery(address: OrderAddress): string {
  const streetPart = [address.street.trim(), address.number.trim()].filter(Boolean).join(', ');
  const city = address.city?.trim() || DEFAULT_CITY;
  const state = address.state?.trim() || DEFAULT_STATE;
  const cityState = [city, state].filter(Boolean).join(' - ');
  return [streetPart, address.neighborhood.trim(), cityState, 'Brasil']
    .filter(Boolean)
    .join(', ');
}

/**
 * Monta a URL universal gratuita do Google Maps para abrir busca/rota do endereço
 * diretamente no app do entregador, sem necessidade de chave de API.
 */
export function buildGoogleMapsDirectionUrl(address: OrderAddress): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(buildFullAddressQuery(address))}`;
}

/**
 * Monta a URL gratuita do Waze para iniciar navegação até o endereço informado.
 */
export function buildWazeDirectionUrl(address: OrderAddress): string {
  return `https://waze.com/ul?q=${encodeURIComponent(buildFullAddressQuery(address))}&navigate=yes`;
}

/** Dados opcionais do pedido incluídos no texto compartilhado com o entregador. */
export interface RouteShareDetails {
  customerName?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

/**
 * Monta texto pronto para compartilhar com o entregador contendo nome, forma de
 * pagamento, endereço, observações e links separados para Google Maps e Waze.
 */
export function buildRouteShareText(address: OrderAddress, details?: string | RouteShareDetails): string {
  const opts: RouteShareDetails = typeof details === 'string' ? { notes: details } : (details ?? {});
  const customerName = opts.customerName?.trim() ?? '';
  const paymentLabel = opts.paymentMethod ? PAYMENT_METHOD_LABELS[opts.paymentMethod] : '';
  const streetPart = [address.street.trim(), address.number.trim()].filter(Boolean).join(', ');
  const complement = address.complement.trim();
  const addressLine = [streetPart, address.neighborhood.trim(), complement].filter(Boolean).join(' - ');
  const cleanNotes = opts.notes?.trim() ?? '';
  const shouldShowNotes = Boolean(cleanNotes) && cleanNotes.toLowerCase() !== complement.toLowerCase();
  const mapsUrl = buildGoogleMapsDirectionUrl(address);
  const wazeUrl = buildWazeDirectionUrl(address);

  const infoLines = [
    ...(customerName ? [`Nome: ${customerName}`] : []),
    ...(paymentLabel ? [`Pagamento: ${paymentLabel}`] : []),
    ...(addressLine ? [`Endereço: ${addressLine}`] : []),
    ...(shouldShowNotes ? [`Obs: ${cleanNotes}`] : []),
  ];

  const blocks = [
    ...(infoLines.length > 0 ? [infoLines.join('\n')] : []),
    `Google Maps:\n${mapsUrl}`,
    `Waze:\n${wazeUrl}`,
  ];

  return blocks.join('\n\n');
}
