import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribeDailyMotoboysByDate } from '@/src/services/dailyExpenseOps';
import type { DailyExpense } from '@/src/types/expense';
import { useDailyMotoboys } from './useDailyMotoboys';

vi.mock('@/src/services/dailyExpenseOps', () => ({
  subscribeDailyMotoboysByDate: vi.fn(),
}));

const ENTRY: DailyExpense = {
  id: 'd1',
  operationDate: '2026-12-27',
  expenseTypeId: 'm1',
  expenseName: 'Motoboy 1',
  expenseRole: 'motoboy',
  amountCents: 8000,
  notes: '',
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
};

describe('useDailyMotoboys', () => {
  beforeEach(() => vi.clearAllMocks());

  it('assina motoboys do dia para vínculo nos pedidos', () => {
    vi.mocked(subscribeDailyMotoboysByDate).mockImplementation((_date, onData) => {
      onData([ENTRY]);
      return vi.fn();
    });

    const { result } = renderHook(() => useDailyMotoboys('u1', '2026-12-27'));
    expect(result.current.motoboys).toEqual([ENTRY]);
    expect(result.current.error).toBeNull();
  });

  it('expõe mensagem de erro quando a assinatura falha', () => {
    vi.mocked(subscribeDailyMotoboysByDate).mockImplementation((_date, _onData, onError) => {
      onError(new Error('denied'));
      return vi.fn();
    });

    const { result } = renderHook(() => useDailyMotoboys('u1', '2026-12-27'));
    expect(result.current.error).toMatch(/Erro ao carregar motoboys do dia/i);
  });
});
