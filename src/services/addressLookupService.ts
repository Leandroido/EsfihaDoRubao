import { formatCep, normalizeCep } from '@/src/utils/addressUtils';

/** Endereço estruturado retornado pela API pública do ViaCEP. */
export interface AddressSuggestion {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
}

const VIACEP_BASE_URL = (import.meta.env.VITE_VIACEP_BASE_URL as string | undefined)?.trim() || 'https://viacep.com.br/ws';

function mapViaCepItem(item: ViaCepResponse): AddressSuggestion {
  return {
    cep: formatCep(item.cep ?? ''),
    street: (item.logradouro ?? '').trim(),
    neighborhood: (item.bairro ?? '').trim(),
    city: (item.localidade ?? '').trim(),
    state: (item.uf ?? '').trim().toUpperCase(),
  };
}

/**
 * Consulta um endereço exato a partir de um CEP de 8 dígitos usando a API pública do ViaCEP.
 */
export async function fetchAddressByCep(cep: string): Promise<AddressSuggestion> {
  const cleanCep = normalizeCep(cep);
  if (cleanCep.length !== 8) {
    throw new Error('Informe um CEP válido com 8 dígitos.');
  }

  let response: Response;
  try {
    response = await fetch(`${VIACEP_BASE_URL}/${cleanCep}/json/`);
  } catch {
    throw new Error('Não foi possível consultar o CEP. Verifique sua conexão.');
  }

  if (!response.ok) {
    throw new Error('Serviço de CEP indisponível no momento.');
  }

  const data = (await response.json()) as ViaCepResponse;
  if (data.erro === true || data.erro === 'true') {
    throw new Error('CEP não encontrado.');
  }

  return mapViaCepItem(data);
}

/**
 * Busca sugestões de ruas e bairros por UF, cidade e trecho do logradouro (mínimo 3 caracteres).
 */
export async function searchAddressesByStreet(
  state: string,
  city: string,
  streetQuery: string,
): Promise<AddressSuggestion[]> {
  const cleanState = state.trim().toUpperCase();
  const cleanCity = city.trim();
  const cleanStreet = streetQuery.trim();

  if (cleanState.length !== 2 || !cleanCity || cleanStreet.length < 3) {
    return [];
  }

  let response: Response;
  try {
    const url = `${VIACEP_BASE_URL}/${cleanState}/${encodeURIComponent(cleanCity)}/${encodeURIComponent(cleanStreet)}/json/`;
    response = await fetch(url);
  } catch {
    throw new Error('Não foi possível buscar ruas agora. Verifique sua conexão.');
  }

  if (!response.ok) {
    throw new Error('Não foi possível consultar sugestões de endereço.');
  }

  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) return [];

  return (data as ViaCepResponse[])
    .filter((item) => Boolean(item.logradouro?.trim()))
    .map(mapViaCepItem)
    .slice(0, 8);
}
