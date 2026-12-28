import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchCepMock, searchStreetMock } = vi.hoisted(() => ({
  fetchCepMock: vi.fn(),
  searchStreetMock: vi.fn(),
}));

vi.mock('@/src/services/addressLookupService', () => ({
  fetchAddressByCep: fetchCepMock,
  searchAddressesByStreet: searchStreetMock,
}));

import { useAddressLookup } from './useAddressLookup';

describe('useAddressLookup', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fetchCepMock.mockReset();
    searchStreetMock.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('dispara busca de rua apenas após debounce de 400ms', async () => {
    searchStreetMock.mockResolvedValue([
      { cep: '11660-050', street: 'Rua Altino Arantes', neighborhood: 'Centro', city: 'Caraguatatuba', state: 'SP' },
    ]);

    const { result } = renderHook(() => useAddressLookup());
    act(() => {
      result.current.queryStreet('Alt');
      result.current.queryStreet('Altino');
    });
    expect(searchStreetMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(400);
      await Promise.resolve();
    });
    expect(searchStreetMock).toHaveBeenCalledTimes(1);
    expect(searchStreetMock).toHaveBeenCalledWith('SP', 'Caraguatatuba', 'Altino');
    expect(result.current.suggestions).toHaveLength(1);
  });

  it('consulta CEP quando completa 8 dígitos', async () => {
    fetchCepMock.mockResolvedValue({
      cep: '11660-000', street: 'Av. Arthur', neighborhood: 'Centro', city: 'Caraguatatuba', state: 'SP',
    });

    const { result } = renderHook(() => useAddressLookup());
    let address = null;
    await act(async () => {
      address = await result.current.lookupCep('11660-000');
    });
    expect(fetchCepMock).toHaveBeenCalledWith('11660000');
    expect(address).not.toBeNull();
  });

  it('cancela busca em andamento e ignora resposta tardia ao limpar sugestões', async () => {
    let resolveSearch!: (value: Array<{ cep: string; street: string; neighborhood: string; city: string; state: string }>) => void;
    searchStreetMock.mockImplementation(
      () => new Promise((resolve) => {
        resolveSearch = resolve;
      }),
    );

    const { result } = renderHook(() => useAddressLookup());
    act(() => {
      result.current.queryStreet('Altino');
      vi.advanceTimersByTime(400);
    });
    expect(result.current.loading).toBe(true);

    act(() => {
      result.current.clearSuggestions();
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.suggestions).toEqual([]);

    await act(async () => {
      resolveSearch([
        { cep: '11660-050', street: 'Rua Altino Arantes', neighborhood: 'Centro', city: 'Caraguatatuba', state: 'SP' },
      ]);
      await Promise.resolve();
    });
    expect(result.current.suggestions).toEqual([]);
  });
});
