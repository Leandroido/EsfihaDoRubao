import type { DeliveryZone } from '@/src/types/catalog';

const PENDING_FEE_STORAGE_KEY = 'esfihadorubao:pending-fee-zones';

const ZONE_WORD_ALIASES: Record<string, string> = {
  jd: 'jardim', pq: 'parque', vl: 'vila', bal: 'balneario', baln: 'balneario',
  res: 'residencial', cj: 'conjunto', conj: 'conjunto', lot: 'loteamento',
  chac: 'chacara', sta: 'santa', sto: 'santo', sra: 'senhora', pca: 'praca',
};

/** Normaliza texto removendo acentos, espaços extras e diferenças de maiúsculas. */
export function normalizeZoneName(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Normaliza variações comuns de preenchimento automático, abreviações e sufixos de taxa/cidade. */
export function canonicalizeZoneName(value: string): string {
  const withoutDisplaySuffix = value
    .replace(/\s*[—–-]\s*(?:r\$\s*[\d.,]+|taxa avulsa|sem taxa)\s*$/i, '')
    .replace(/,\s*[^,]+$/, '')
    .replace(/\s*(?:-|\/)\s*[a-z]{2}\s*$/i, '');
  const base = normalizeZoneName(withoutDisplaySuffix)
    .replace(/['’`]/g, '')
    .replace(/[.,;:()[\]{}/\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return '';
  const expanded = base
    .split(' ')
    .map((word) => ZONE_WORD_ALIASES[word] ?? word)
    .join(' ')
    .replace(/\bnossa senhora\b|\bn senhora\b/g, 'nossa senhora')
    .replace(/^bairro\s+/, '');
  return expanded.trim();
}

/** Encontra uma taxa de entrega existente pelo nome do bairro (ignora acentos, caixa e abreviações comuns). */
export function findZoneByNeighborhood(zones: readonly DeliveryZone[], neighborhood: string): DeliveryZone | undefined {
  const targetNorm = normalizeZoneName(neighborhood);
  const targetCanon = canonicalizeZoneName(neighborhood);
  if (!targetNorm && !targetCanon) return undefined;

  const matches = zones.filter((z) => {
    if (targetNorm && normalizeZoneName(z.neighborhood) === targetNorm) return true;
    return Boolean(targetCanon) && canonicalizeZoneName(z.neighborhood) === targetCanon;
  });
  if (matches.length === 0) return undefined;

  return [...matches].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    const aHasFee = a.feeCents > 0;
    const bHasFee = b.feeCents > 0;
    if (aHasFee !== bHasFee) return aHasFee ? -1 : 1;
    const aExact = normalizeZoneName(a.neighborhood) === targetNorm;
    const bExact = normalizeZoneName(b.neighborhood) === targetNorm;
    if (aExact !== bExact) return aExact ? -1 : 1;
    return 0;
  })[0];
}

/** Mantém IDs pendentes removendo apenas zonas já carregadas que receberam taxa maior que zero. */
export function filterActivePendingZoneIds(pendingIds: readonly string[], zones: readonly DeliveryZone[]): string[] {
  if (zones.length === 0) return [...pendingIds];
  return pendingIds.filter((id) => {
    const zone = zones.find((z) => z.id === id);
    return !zone || zone.feeCents === 0;
  });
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
