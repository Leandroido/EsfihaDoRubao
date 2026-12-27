import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { createMock, deleteMock } = vi.hoisted(() => ({
  createMock: vi.fn(async () => 'e1'),
  deleteMock: vi.fn(async () => undefined),
}));

vi.mock('@/src/services/expenseTypeService', () => ({
  subscribeExpenseTypes: vi.fn((onData: (items: unknown[]) => void) => {
    onData([{ id: 'e0', name: 'Motoboy', role: 'motoboy', defaultAmountCents: 8000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]);
    return vi.fn();
  }),
  createExpenseType: createMock,
  updateExpenseType: vi.fn(async () => undefined),
  toggleExpenseTypeActive: vi.fn(async () => undefined),
  deleteExpenseType: deleteMock,
}));

import { useExpenseTypes } from './useExpenseTypes';

describe('useExpenseTypes', () => {
  it('bloqueia acesso quando não é admin e valida/salva quando é admin', async () => {
    const nonAdmin = renderHook(() => useExpenseTypes('u1', false));
    expect(nonAdmin.result.current.expenseTypes).toEqual([]);

    const { result } = renderHook(() => useExpenseTypes('u1', true));
    expect(result.current.expenseTypes).toHaveLength(1);

    let err: string | null = null;
    await act(async () => {
      err = await result.current.saveExpenseType({ name: 'X', role: 'motoboy', defaultAmountCents: 0, active: true });
    });
    expect(err).not.toBeNull();

    await act(async () => {
      err = await result.current.saveExpenseType({ name: 'Atendente', role: 'atendente', defaultAmountCents: 7000, active: true });
      await result.current.removeExpenseType('e0');
    });
    expect(err).toBeNull();
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith('e0');
  });
});
