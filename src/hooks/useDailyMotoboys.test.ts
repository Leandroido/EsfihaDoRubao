import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { incrementMotoboyExpenseById, subscribeDailyMotoboysByDate } from '@/src/services/dailyExpenseOps';
import type { DailyExpense } from '@/src/types/expense';
import { useDailyMotoboys } from './useDailyMotoboys';

vi.mock('@/src/services/dailyExpenseOps', () => ({
  subscribeDailyMotoboysByDate: vi.fn(),
  incrementMotoboyExpenseById: vi.fn(),
}));

const ENTRY: DailyExpense = {
  id: 'd1',
  operationDate: '2026-12-27',
  expenseTypeId: 'm1',
  expenseName: 'Motoboy 1',
  expenseRole: 'motoboy',
  amountCents: 0,
  notes: '',
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
};

describe('useDailyMotoboys', () => {
  beforeEach(() => vi.clearAllMocks());

  it('assina motoboys do dia e incrementa taxa por ID', async () => {
    vi.mocked(subscribeDailyMotoboysByDate).mockImplementation((_date, onData) => {
      onData([ENTRY]);
      return vi.fn();
    });
    vi.mocked(incrementMotoboyExpenseById).mockResolvedValue(undefined);

    const { result } = renderHook(() => useDailyMotoboys('u1', '2026-12-27'));
    expect(result.current.motoboys).toEqual([ENTRY]);

    let err: string | null = 'x';
    await act(async () => {
      err = await result.current.incrementMotoboyFee('d1', 700);
    });
    expect(err).toBeNull();
    expect(incrementMotoboyExpenseById).toHaveBeenCalledWith('d1', 700);
  });

  it('retorna mensagem amigável quando o incremento falha', async () => {
    vi.mocked(subscribeDailyMotoboysByDate).mockReturnValue(vi.fn());
    vi.mocked(incrementMotoboyExpenseById).mockRejectedValue(new Error('denied'));

    const { result } = renderHook(() => useDailyMotoboys('u1', '2026-12-27'));
    let err: string | null = null;
    await act(async () => {
      err = await result.current.incrementMotoboyFee('d1', 700);
    });
    expect(err).toMatch(/não foi possível somar a taxa/i);
  });
});
