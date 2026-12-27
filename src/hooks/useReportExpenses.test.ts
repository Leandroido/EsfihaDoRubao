import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchDailyExpensesByRange } from '@/src/services/dailyExpenseService';
import type { DailyExpense } from '@/src/types/expense';
import { useReportExpenses } from './useReportExpenses';

vi.mock('@/src/services/dailyExpenseService', () => ({
  fetchDailyExpensesByRange: vi.fn(),
}));

const sampleExpense: DailyExpense = {
  id: 'e1',
  operationDate: '2026-12-20',
  expenseTypeId: 't1',
  expenseName: 'Motoboy',
  expenseRole: 'motoboy',
  amountCents: 8000,
  notes: '',
  ownerId: 'u1',
  createdAt: '2026-12-20T12:00:00Z',
  updatedAt: '2026-12-20T12:00:00Z',
};

describe('useReportExpenses', () => {
  beforeEach(() => vi.clearAllMocks());

  it('não busca gastos quando usuário não é administrador', () => {
    const { result } = renderHook(() => useReportExpenses('u1', '2026-12-01', '2026-12-31', false));
    expect(fetchDailyExpensesByRange).not.toHaveBeenCalled();
    expect(result.current.totalExpensesCents).toBeUndefined();
    expect(result.current.expensesByDate).toBeUndefined();
  });

  it('busca e agrupa gastos por data quando administrador', async () => {
    vi.mocked(fetchDailyExpensesByRange).mockResolvedValue([sampleExpense]);
    const { result } = renderHook(() => useReportExpenses('u1', '2026-12-01', '2026-12-31', true));

    await waitFor(() => expect(result.current.totalExpensesCents).toBe(8000));
    expect(result.current.expensesByDate).toEqual({ '2026-12-20': 8000 });
    expect(result.current.error).toBeNull();
  });

  it('expõe erro e omite totais quando a busca de gastos falha', async () => {
    vi.mocked(fetchDailyExpensesByRange).mockRejectedValue(new Error('permission-denied'));
    const { result } = renderHook(() => useReportExpenses('u1', '2026-12-01', '2026-12-31', true));

    await waitFor(() => expect(result.current.error).toMatch(/Não foi possível carregar os gastos/i));
    expect(result.current.totalExpensesCents).toBeUndefined();
    expect(result.current.expensesByDate).toBeUndefined();
  });
});
