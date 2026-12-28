import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchAddressByCep,
  searchAddressesByStreet,
  type AddressSuggestion,
} from '@/src/services/addressLookupService';
import { DEFAULT_CITY, DEFAULT_STATE, normalizeCep } from '@/src/utils/addressUtils';

interface UseAddressLookupOptions {
  state?: string;
  city?: string;
  debounceMs?: number;
}

/**
 * Gerencia busca automática de endereço por CEP (8 dígitos) e sugestões por rua (debounce 400ms).
 */
export function useAddressLookup(options: UseAddressLookupOptions = {}) {
  const state = options.state ?? DEFAULT_STATE;
  const city = options.city ?? DEFAULT_CITY;
  const debounceMs = options.debounceMs ?? 400;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const timerRef = useRef<number | null>(null);
  const lastCepRef = useRef('');
  const requestIdRef = useRef(0);

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  const clearSuggestions = useCallback(() => {
    cancelPending();
    requestIdRef.current += 1;
    setLoading(false);
    setSuggestions([]);
    setError(null);
  }, [cancelPending]);

  const lookupCep = useCallback(
    async (rawCep: string): Promise<AddressSuggestion | null> => {
      const clean = normalizeCep(rawCep);
      if (clean.length < 8) {
        lastCepRef.current = '';
        return null;
      }
      if (clean === lastCepRef.current) return null;

      cancelPending();
      lastCepRef.current = clean;
      const currentReq = ++requestIdRef.current;
      setLoading(true);
      setError(null);
      setSuggestions([]);

      try {
        const result = await fetchAddressByCep(clean);
        if (currentReq !== requestIdRef.current) return null;
        return result;
      } catch (err) {
        if (currentReq === requestIdRef.current) {
          setError(err instanceof Error ? err.message : 'Erro ao consultar CEP.');
        }
        return null;
      } finally {
        if (currentReq === requestIdRef.current) setLoading(false);
      }
    },
    [cancelPending],
  );

  const queryStreet = useCallback(
    (streetText: string) => {
      cancelPending();
      const trimmed = streetText.trim();
      if (trimmed.length < 3) {
        setSuggestions([]);
        setError(null);
        return;
      }

      timerRef.current = window.setTimeout(() => {
        const currentReq = ++requestIdRef.current;
        setLoading(true);
        setError(null);

        void searchAddressesByStreet(state, city, trimmed)
          .then((results) => {
            if (currentReq !== requestIdRef.current) return;
            setSuggestions(results);
          })
          .catch((err) => {
            if (currentReq !== requestIdRef.current) return;
            setError(err instanceof Error ? err.message : 'Erro ao buscar ruas.');
            setSuggestions([]);
          })
          .finally(() => {
            if (currentReq === requestIdRef.current) setLoading(false);
          });
      }, debounceMs);
    },
    [cancelPending, city, debounceMs, state],
  );

  return { loading, error, suggestions, lookupCep, queryStreet, clearSuggestions };
}
