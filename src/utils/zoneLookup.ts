import type { DeliveryZone } from '@/src/types/catalog';

const PENDING_FEE_STORAGE_KEY = 'esfihadorubao:pending-fee-zones';

/** Normaliza texto removendo acentos, espaços extras e diferenças de maiúsculas. */
export function normalizeZoneName(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Encontra uma taxa de entrega existente pelo nome do bairro (ignora acentos e caixa). */
export function findZoneByNeighborhood(zones: readonly DeliveryZone[], neighborhood: string): DeliveryZone | undefined {
  const target = normalizeZoneName(neighborhood);
  if (!target) return undefined;
  const activeMatch = zones.find((z) => z.active && normalizeZoneName(z.neighborhood) === target);
  if (activeMatch) return activeMatch;
  return zones.find((z) => normalizeZoneName(z.neighborhood) === target);
}

/** Carrega os IDs de bairros pré-cadastrados que ainda aguardam definição da taxa. */
export function loadPendingFeeZoneIds(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_FEE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Salva os IDs de bairros pendentes de taxa no localStorage. */
export function savePendingFeeZoneIds(ids: readonly string[]): void {
  try {
    localStorage.setItem(PENDING_FEE_STORAGE_KEY, JSON.stringify([...new Set(ids)]));
  } catch {
    // Ignora erro se localStorage estiver indisponível.
  }
}
