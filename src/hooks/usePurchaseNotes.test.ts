import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { subscribeMock, saveBatchMock, fetchHistoryMock } = vi.hoisted(() => ({
  subscribeMock: vi.fn((onData) => { onData([]); return () => {}; }),
  saveBatchMock: vi.fn(),
  fetchHistoryMock: vi.fn(),
}));

vi.mock('@/src/services/purchaseNoteService', () => ({
  subscribePurchaseNotes: subscribeMock,
  savePurchaseNoteBatch: saveBatchMock,
  fetchIngredientPriceHistory: fetchHistoryMock,
}));

import { usePurchaseNotes } from './usePurchaseNotes';

describe('usePurchaseNotes', () => {
  beforeEach(() => {
    saveBatchMock.mockReset().mockResolvedValue('n1');
    fetchHistoryMock.mockReset().mockResolvedValue([]);
  });

  it('valida nota de compra e delega salvamento e carregamento de histórico', async () => {
    const { result } = renderHook(() => usePurchaseNotes('u1', []));
    let err: string | null = null;
    await act(async () => {
      err = await result.current.savePurchaseNote({ noteDate: '2026-12-21', supplier: 'A', notes: '', items: [] });
    });
    expect(err).not.toBeNull();

    await act(async () => {
      err = await result.current.savePurchaseNote({
        noteDate: '2026-12-21', supplier: 'A', notes: '',
        items: [{ ingredientId: 'i1', ingredientName: 'Queijo', unit: 'kg', previousCostCents: 4000, newCostCents: 4200, isNew: false }],
      });
    });
    expect(err).toBeNull();
    expect(saveBatchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.loadPriceHistory('i1');
    });
    expect(fetchHistoryMock).toHaveBeenCalledWith('i1');
  });
});
