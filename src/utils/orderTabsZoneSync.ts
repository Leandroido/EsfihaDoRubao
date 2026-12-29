import type { DeliveryZone } from '@/src/types/catalog';
import type { OrderDraft, OrderTabsState } from '@/src/types/order';
import { parseReaisToCents } from './currency';
import { findZoneByNeighborhood } from './zoneLookup';

/** Reconcilia o bairro de um rascunho com zonas carregadas após o carregamento inicial ou preenchimento automático. */
export function reconcileDraftZone(draft: OrderDraft, zones: readonly DeliveryZone[]): OrderDraft {
  if (draft.fulfillmentType === 'retirada' || zones.length === 0) return draft;
  const neighborhood = draft.address.neighborhood.trim();
  if (!neighborhood) return draft;

  const currentZone = draft.selectedZoneId && draft.selectedZoneId !== 'custom'
    ? zones.find((z) => z.id === draft.selectedZoneId)
    : undefined;
  if (currentZone) return draft;

  const matched = findZoneByNeighborhood(zones, neighborhood);
  if (!matched) return draft;

  if (draft.selectedZoneId === 'custom') {
    const customFeeCents = parseReaisToCents(draft.customFeeText);
    const matchesZoneFee = !draft.customFeeText.trim() || customFeeCents === matched.feeCents;
    if (!matchesZoneFee) return draft;
  }

  return {
    ...draft,
    selectedZoneId: matched.id,
    customFeeText: '',
    address: { ...draft.address, neighborhood: matched.neighborhood },
  };
}

/** Reconcilia todas as abas abertas com a lista de bairros cadastrados sem alterar referências quando não há mudanças. */
export function reconcileOrderTabsWithZones(state: OrderTabsState, zones: readonly DeliveryZone[]): OrderTabsState {
  if (zones.length === 0 || state.tabs.length === 0) return state;
  let changed = false;
  const nextTabs = state.tabs.map((tab) => {
    const nextDraft = reconcileDraftZone(tab.draft, zones);
    if (nextDraft === tab.draft) return tab;
    changed = true;
    return { ...tab, draft: nextDraft };
  });
  return changed ? { ...state, tabs: nextTabs } : state;
}
