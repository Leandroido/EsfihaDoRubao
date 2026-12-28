import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ExpenseType } from '@/src/types/expense';

const { createMock, updateMock, deleteMock, fetchLatestMock } = vi.hoisted(() => ({
  createMock: vi.fn(async () => 'de1'),
  updateMock: vi.fn(async () => undefined),
  deleteMock: vi.fn(async () => undefined),
  fetchLatestMock: vi.fn(async () => ({
    dateIso: '2026-12-26',
    entries: [
      { id: 'prev1', expenseTypeId: 't_moto', expenseName: 'Carlos Motoboy', expenseRole: 'motoboy', amountCents: 5000, notes: '' },
      { id: 'prev2', expenseTypeId: 't_atend', expenseName: 'Maria Atendente', expenseRole: 'atendente', amountCents: 8000, notes: 'Fixo' },
    ],
  })),
}));

vi.mock('@/src/services/dailyExpenseService', () => ({
  subscribeDailyExpensesByDate: vi.fn((_date: string, onData: (items: unknown[]) => void) => {
    onData([{
      id: 'de0', operationDate: '2026-12-27', expenseTypeId: 'e1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: 8000, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '',
    }]);
    return vi.fn();
  }),
  createDailyExpense: createMock,
  updateDailyExpense: updateMock,
  deleteDailyExpense: deleteMock,
}));

vi.mock('@/src/services/dailyExpenseOps', () => ({
  fetchLatestDailyExpensesBefore: fetchLatestMock,
}));

import { useDailyExpenses } from './useDailyExpenses';

describe('useDailyExpenses', () => {
  it('soma gastos do dia, valida valores e permite adicionar/editar/remover quando admin', async () => {
    const nonAdmin = renderHook(() => useDailyExpenses('u1', '2026-12-27', false));
    expect(nonAdmin.result.current.expenses).toEqual([]);
    expect(nonAdmin.result.current.totalCents).toBe(0);

    const { result } = renderHook(() => useDailyExpenses('u1', '2026-12-27', true));
    expect(result.current.totalCents).toBe(8000);

    let err: string | null = null;
    await act(async () => {
      err = await result.current.addExpense({
        operationDate: '2026-12-27', expenseTypeId: 'e2', expenseName: 'Atendente',
        expenseRole: 'atendente', amountCents: -100, notes: '',
      });
    });
    expect(err).not.toBeNull();

    await act(async () => {
      err = await result.current.addExpense({
        operationDate: '2026-12-27', expenseTypeId: 'e2', expenseName: 'Atendente',
        expenseRole: 'atendente', amountCents: 7000, notes: '',
      });
      await result.current.editExpense('de0', { expenseName: 'Motoboy', expenseRole: 'motoboy', amountCents: 9000, notes: '' });
      await result.current.removeExpense('de0');
    });
    expect(err).toBeNull();
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith('de0');
  });

  it('ao copiar gastos do último dia, inicializa motoboys com 0 e mantém valor de outros papéis', async () => {
    createMock.mockClear();
    const { result } = renderHook(() => useDailyExpenses('u1', '2026-12-27', true));
    const activeTypes: ExpenseType[] = [
      { id: 't_moto', name: 'Carlos Motoboy', role: 'motoboy', defaultAmountCents: 0, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 't_atend', name: 'Maria Atendente', role: 'atendente', defaultAmountCents: 8000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    let copyResult: { copiedCount: number; sourceDate?: string } | undefined;
    await act(async () => {
      copyResult = await result.current.copyFromPreviousDay(activeTypes);
    });

    expect(copyResult?.copiedCount).toBe(2);
    expect(copyResult?.sourceDate).toBe('2026-12-26');
    expect(createMock).toHaveBeenCalledWith('u1', expect.objectContaining({
      expenseTypeId: 't_moto',
      expenseRole: 'motoboy',
      amountCents: 0,
    }));
    expect(createMock).toHaveBeenCalledWith('u1', expect.objectContaining({
      expenseTypeId: 't_atend',
      expenseRole: 'atendente',
      amountCents: 8000,
    }));
  });
});
