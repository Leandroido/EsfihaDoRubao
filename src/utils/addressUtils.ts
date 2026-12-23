import type { OrderAddress } from '@/src/types/order';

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

/**
 * Monta a URL universal gratuita do Google Maps para abrir busca/rota do endereço
 * diretamente no app do entregador, sem necessidade de chave de API.
 */
export function buildGoogleMapsDirectionUrl(address: OrderAddress): string {
  const streetPart = [address.street.trim(), address.number.trim()].filter(Boolean).join(', ');
  const city = (address.city?.trim() || DEFAULT_CITY);
  const state = (address.state?.trim() || DEFAULT_STATE);
  const cityState = [city, state].filter(Boolean).join(' - ');
  const fullAddress = [streetPart, address.neighborhood.trim(), cityState, 'Brasil']
    .filter(Boolean)
    .join(', ');

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;
}
