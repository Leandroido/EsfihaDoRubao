import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useAddressLookup } from '@/src/hooks/useAddressLookup';
import type { AddressSuggestion } from '@/src/services/addressLookupService';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import type { OrderAddress } from '@/src/types/order';
import { DEFAULT_CITY, DEFAULT_STATE } from '@/src/utils/addressUtils';
import { findZoneByNeighborhood, normalizeZoneName } from '@/src/utils/zoneLookup';

interface UseStreetSuggestionSelectParams {
  city: string;
  state: string;
  zones: DeliveryZone[];
  numberInputRef: RefObject<HTMLInputElement | null>;
  onUpdateAddress: <K extends keyof OrderAddress>(field: K, value: string) => void;
  onSelectZone: (zoneId: string, neighborhoodOverride?: string) => void;
  onMarkZoneFeePending?: (zoneId: string) => void;
  onCreateZoneInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
  onClearInlineFeeError: () => void;
  onInlineFeeError: (message: string) => void;
  onInlineZoneCreated: () => void;
}

/** Gerencia autocomplete de rua, navegação por teclado nas sugestões e vínculo/pré-cadastro do bairro encontrado. */
export function useStreetSuggestionSelect(params: UseStreetSuggestionSelectParams) {
  const {
    city, state, zones, numberInputRef, onUpdateAddress, onSelectZone,
    onMarkZoneFeePending, onCreateZoneInline, onClearInlineFeeError, onInlineFeeError, onInlineZoneCreated,
  } = params;
  const lookup = useAddressLookup({ city, state });
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const suggestionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const creatingZoneRef = useRef<string | null>(null);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [lookup.suggestions]);

  useEffect(() => {
    if (lookup.suggestions.length === 0) return;
    suggestionRefs.current[highlightedIdx]?.scrollIntoView?.({ block: 'nearest' });
  }, [highlightedIdx, lookup.suggestions.length]);

  const applySuggestion = async (item: AddressSuggestion) => {
    onUpdateAddress('cep', item.cep);
    onUpdateAddress('street', item.street);
    onUpdateAddress('neighborhood', item.neighborhood);
    onUpdateAddress('city', item.city || DEFAULT_CITY);
    onUpdateAddress('state', item.state || DEFAULT_STATE);
    lookup.clearSuggestions();
    onClearInlineFeeError();

    const neighborhood = item.neighborhood.trim();
    if (neighborhood) {
      const matched = findZoneByNeighborhood(zones, neighborhood);
      if (matched) {
        onSelectZone(matched.id, matched.neighborhood);
        window.setTimeout(() => numberInputRef.current?.focus(), 0);
        return;
      }
      if (neighborhood.length >= 2 && onCreateZoneInline) {
        const normalized = normalizeZoneName(neighborhood);
        if (creatingZoneRef.current !== normalized) {
          creatingZoneRef.current = normalized;
          try {
            const created = await onCreateZoneInline({ neighborhood, feeCents: 0, active: true });
            if (created.id) {
              onMarkZoneFeePending?.(created.id);
              onSelectZone(created.id, neighborhood);
              onInlineZoneCreated();
              window.setTimeout(() => numberInputRef.current?.focus(), 0);
              return;
            }
            if (created.error) onInlineFeeError(created.error);
          } finally {
            creatingZoneRef.current = null;
          }
        }
      }
    }
    window.setTimeout(() => numberInputRef.current?.focus(), 0);
  };

  const handleStreetChange = (value: string) => {
    onUpdateAddress('street', value);
    lookup.queryStreet(value);
  };

  const handleStreetKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = lookup.suggestions.length;
    if (count === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIdx((prev) => Math.min(count - 1, prev + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIdx((prev) => Math.max(0, prev - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = lookup.suggestions[highlightedIdx] ?? lookup.suggestions[0];
      if (target) void applySuggestion(target);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      lookup.clearSuggestions();
    }
  };

  return {
    loading: lookup.loading, error: lookup.error, suggestions: lookup.suggestions,
    highlightedIdx, setHighlightedIdx, suggestionRefs,
    applySuggestion, handleStreetChange, handleStreetKeyDown,
    clearSuggestions: lookup.clearSuggestions,
  };
}
