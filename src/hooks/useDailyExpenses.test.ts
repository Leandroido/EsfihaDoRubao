import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { createMock, updateMock, deleteMock } = vi.hoisted(() => ({
  createMock: vi.fn(async () => 'de1'),
  updateMock: vi.fn(async () => undefined),
  deleteMock: vi.fn(async () => undefined),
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
});
