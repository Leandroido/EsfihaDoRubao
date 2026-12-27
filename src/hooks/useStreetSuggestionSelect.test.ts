import { act, renderHook } from '@testing-library/react';
import type { KeyboardEvent } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AddressSuggestion } from '@/src/services/addressLookupService';
import type { DeliveryZone } from '@/src/types/catalog';
import { useStreetSuggestionSelect } from './useStreetSuggestionSelect';

let mockSuggestions: AddressSuggestion[] = [];
const queryStreetMock = vi.fn();
const clearSuggestionsMock = vi.fn();

vi.mock('@/src/hooks/useAddressLookup', () => ({
  useAddressLookup: () => ({
    suggestions: mockSuggestions,
    loading: false,
    error: null,
    lookupCep: vi.fn(),
    queryStreet: queryStreetMock,
    clearSuggestions: clearSuggestionsMock,
  }),
}));

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

function createParams(overrides: Partial<Parameters<typeof useStreetSuggestionSelect>[0]> = {}) {
  return {
    city: 'Caraguatatuba',
    state: 'SP',
    zones: ZONES,
    numberInputRef: { current: null },
    onUpdateAddress: vi.fn(),
    onSelectZone: vi.fn(),
    onMarkZoneFeePending: vi.fn(),
    onCreateZoneInline: vi.fn(async () => ({ id: 'z-new' })),
    onClearInlineFeeError: vi.fn(),
    onInlineFeeError: vi.fn(),
    onInlineZoneCreated: vi.fn(),
    ...overrides,
  };
}

describe('useStreetSuggestionSelect', () => {
  beforeEach(() => {
    mockSuggestions = [];
    queryStreetMock.mockReset();
    clearSuggestionsMock.mockReset();
  });

  it('vincula bairro existente ao aplicar sugestão de endereço', async () => {
    const params = createParams();
    const { result } = renderHook(() => useStreetSuggestionSelect(params));

    await act(async () => {
      await result.current.applySuggestion({
        cep: '11660-000', street: 'Rua A', neighborhood: 'centro', city: 'Caraguatatuba', state: 'SP',
      });
    });

    expect(params.onUpdateAddress).toHaveBeenCalledWith('street', 'Rua A');
    expect(params.onSelectZone).toHaveBeenCalledWith('z1', 'Centro');
    expect(params.onCreateZoneInline).not.toHaveBeenCalled();
    expect(clearSuggestionsMock).toHaveBeenCalledTimes(1);
  });

  it('pré-cadastra bairro novo e navega sugestões com ArrowDown, Enter e Escape', async () => {
    mockSuggestions = [
      { cep: '11660-001', street: 'Rua Um', neighborhood: 'Centro', city: 'Caraguatatuba', state: 'SP' },
      { cep: '11660-002', street: 'Rua Dois', neighborhood: 'Bairro Novo', city: 'Caraguatatuba', state: 'SP' },
    ];
    const params = createParams();
    const { result } = renderHook(() => useStreetSuggestionSelect(params));

    act(() => {
      result.current.handleStreetChange('Rua');
      result.current.handleStreetKeyDown({ key: 'ArrowDown', preventDefault: vi.fn() } as unknown as KeyboardEvent<HTMLInputElement>);
    });
    expect(queryStreetMock).toHaveBeenCalledWith('Rua');
    expect(result.current.highlightedIdx).toBe(1);

    await act(async () => {
      result.current.handleStreetKeyDown({ key: 'Enter', preventDefault: vi.fn() } as unknown as KeyboardEvent<HTMLInputElement>);
      await Promise.resolve();
    });
    expect(params.onCreateZoneInline).toHaveBeenCalledWith({ neighborhood: 'Bairro Novo', feeCents: 0, active: true });
    expect(params.onMarkZoneFeePending).toHaveBeenCalledWith('z-new');
    expect(params.onInlineZoneCreated).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.handleStreetKeyDown({ key: 'Escape', preventDefault: vi.fn() } as unknown as KeyboardEvent<HTMLInputElement>);
    });
    expect(clearSuggestionsMock).toHaveBeenCalled();
  });
});
