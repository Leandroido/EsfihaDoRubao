import type { DeliveryZone } from '@/src/types/catalog';
import { formatCents } from './currency';
import { normalizeZoneName } from './zoneLookup';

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

/** Retorna o nome inicial pré-preenchido para cadastro rápido caso não exista bairro idêntico. */
export function getCreateZoneInitialName(activeZones: readonly DeliveryZone[], query: string): string {
  const trimmed = query.trim();
  const normalized = normalizeZoneName(trimmed);
  const hasExactMatch = Boolean(normalized) && activeZones.some((z) => normalizeZoneName(z.neighborhood) === normalized);
  return trimmed.length >= 2 && !hasExactMatch ? trimmed : '';
}

/** Monta as opções filtradas do seletor de bairros incluindo taxa avulsa e criação inline. */
export function buildZoneSelectOptions(
  activeZones: readonly DeliveryZone[],
  query: string,
  pendingSet: ReadonlySet<string>,
  includeCreate: boolean,
): ZoneSelectOption[] {
  const normalizedQuery = normalizeZoneName(query.trim());
  const filtered = activeZones.filter(
    (z) => !normalizedQuery || normalizeZoneName(z.neighborhood).includes(normalizedQuery),
  );
  const list: ZoneSelectOption[] = filtered.map((z) => {
    const isPending = pendingSet.has(z.id);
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
