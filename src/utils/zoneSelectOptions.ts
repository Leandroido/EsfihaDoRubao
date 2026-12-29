import type { DeliveryZone } from '@/src/types/catalog';
import { formatCents } from './currency';
import { canonicalizeZoneName, findZoneByNeighborhood, normalizeZoneName } from './zoneLookup';

export interface ZoneSelectOption {
  id: string;
  label: string;
  meta: string;
  zone?: DeliveryZone;
  isPending?: boolean;
  isCreate?: boolean;
}

/** Formata o texto visível no campo de busca de bairro conforme estado aberto e seleção atual. */
export function formatSelectedZoneDisplay(
  open: boolean,
  query: string,
  selectedZoneId: string,
  selectedZone: DeliveryZone | undefined,
  neighborhoodValue: string,
  effectiveFeePending: boolean,
): string {
  if (open) return query;
  const trimmedNeighborhood = neighborhoodValue.trim();
  if (selectedZoneId === 'custom') {
    return trimmedNeighborhood ? `${trimmedNeighborhood} — Taxa avulsa` : 'Taxa avulsa';
  }
  if (selectedZone) {
    return effectiveFeePending
      ? `${selectedZone.neighborhood} — Sem taxa`
      : `${selectedZone.neighborhood} — ${formatCents(selectedZone.feeCents)}`;
  }
  if (trimmedNeighborhood) {
    return effectiveFeePending ? `${trimmedNeighborhood} — Sem taxa` : trimmedNeighborhood;
  }
  return '';
}

/** Retorna o nome inicial pré-preenchido para cadastro rápido caso não exista bairro equivalente cadastrado. */
export function getCreateZoneInitialName(activeZones: readonly DeliveryZone[], query: string): string {
  const trimmed = query.trim();
  const hasMatch = Boolean(trimmed) && Boolean(findZoneByNeighborhood(activeZones, trimmed));
  return trimmed.length >= 2 && !hasMatch ? trimmed : '';
}

/** Monta as opções filtradas do seletor de bairros incluindo taxa avulsa e criação inline. */
export function buildZoneSelectOptions(
  activeZones: readonly DeliveryZone[],
  query: string,
  pendingSet: ReadonlySet<string>,
  includeCreate: boolean,
): ZoneSelectOption[] {
  const normalizedQuery = normalizeZoneName(query.trim());
  const canonicalQuery = canonicalizeZoneName(query);
  const filtered = activeZones.filter((z) => {
    if (!normalizedQuery && !canonicalQuery) return true;
    if (normalizedQuery && normalizeZoneName(z.neighborhood).includes(normalizedQuery)) return true;
    return Boolean(canonicalQuery) && canonicalizeZoneName(z.neighborhood).includes(canonicalQuery);
  });
  const list: ZoneSelectOption[] = filtered.map((z) => {
    const isPending = pendingSet.has(z.id) && z.feeCents === 0;
    return {
      id: z.id,
      label: z.neighborhood,
      meta: isPending ? 'Sem taxa' : formatCents(z.feeCents),
      zone: z,
      isPending,
    };
  });
  list.push({ id: 'custom', label: 'Informar taxa avulsa', meta: 'Manual' });
  if (includeCreate) {
    const namedCreate = getCreateZoneInitialName(activeZones, query);
    list.push({
      id: '__create__',
      label: namedCreate ? `Cadastrar «${namedCreate}»` : 'Nova taxa / bairro',
      meta: 'Novo',
      isCreate: true,
    });
  }
  return list;
}
