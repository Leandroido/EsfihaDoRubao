import { describe, expect, it } from 'vitest';
import {
  buildDailyExpensePayload,
  buildExpenseTypePayload,
  mapFirestoreDocToDailyExpense,
  mapFirestoreDocToExpenseType,
} from './expenseMapper';

describe('expenseMapper', () => {
  it('sanitiza e mapeia ExpenseType corretamente', () => {
    const payload = buildExpenseTypePayload({
      name: '  Motoboy  ',
      role: 'motoboy',
      defaultAmountCents: 8000,
      active: true,
    });
    expect(payload).toEqual({
      name: 'Motoboy',
      role: 'motoboy',
      defaultAmountCents: 8000,
      active: true,
    });

    const mapped = mapFirestoreDocToExpenseType('e1', {
      name: 'Atendente',
      role: 'invalido',
      defaultAmountCents: 5500,
      active: true,
      ownerId: 'u1',
      createdAt: '2026-12-27T00:00:00.000Z',
      updatedAt: '2026-12-27T00:00:00.000Z',
    }, String);
    expect(mapped.role).toBe('outros');
    expect(mapped.defaultAmountCents).toBe(5500);
  });

  it('sanitiza e mapeia DailyExpense corretamente', () => {
    const payload = buildDailyExpensePayload({
      operationDate: '2026-12-27',
      expenseTypeId: 'e1',
      expenseName: '  Ajudante  ',
      expenseRole: 'ajudante',
      amountCents: 6000,
      notes: '  Turno noite  ',
    });
    expect(payload).toEqual({
      operationDate: '2026-12-27',
      expenseTypeId: 'e1',
      expenseName: 'Ajudante',
      expenseRole: 'ajudante',
      amountCents: 6000,
      notes: 'Turno noite',
    });

    const mapped = mapFirestoreDocToDailyExpense('d1', { ...payload, ownerId: 'u1', createdAt: 't1', updatedAt: 't2' }, String);
    expect(mapped.id).toBe('d1');
    expect(mapped.amountCents).toBe(6000);
  });
});
