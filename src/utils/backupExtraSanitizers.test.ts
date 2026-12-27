import { describe, expect, it } from 'vitest';
import {
  sanitizeCustomerRecord,
  sanitizeDailyExpenseRecord,
  sanitizeExpenseTypeRecord,
} from './backupExtraSanitizers';

describe('backupExtraSanitizers', () => {
  it('sanitiza clientes preservando phoneKey e rejeitando telefone curto', () => {
    expect(sanitizeCustomerRecord({ id: '12991234567', phone: '(12) 99123-4567', name: 'Ana', deliveryFeeCents: 600 }, 'u1'))
      .toEqual({
        phoneKey: '12991234567',
        phone: '(12) 99123-4567',
        name: 'Ana',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 600,
        deliveryNotes: '',
        ownerId: 'u1',
      });
    expect(sanitizeCustomerRecord({ id: '123', phone: '123', name: 'Curto' }, 'u1')).toBeNull();
  });

  it('sanitiza tipos de gasto e lançamentos diários', () => {
    expect(sanitizeExpenseTypeRecord({ name: 'Motoboy', role: 'motoboy', defaultAmountCents: 8000, active: true }, 'u1'))
      .toEqual({ name: 'Motoboy', role: 'motoboy', defaultAmountCents: 8000, active: true, ownerId: 'u1' });
    expect(sanitizeExpenseTypeRecord({ name: 'A', role: 'motoboy' }, 'u1')).toBeNull();

    expect(sanitizeDailyExpenseRecord({
      operationDate: '2026-12-27', expenseTypeId: 't1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: 8500, notes: 'Com taxa',
    }, 'u1')).toEqual({
      operationDate: '2026-12-27', expenseTypeId: 't1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: 8500, notes: 'Com taxa', ownerId: 'u1',
    });
    expect(sanitizeDailyExpenseRecord({ expenseTypeId: 't1', expenseName: 'Motoboy', amountCents: 0 }, 'u1')).toMatchObject({ amountCents: 0 });
    expect(sanitizeDailyExpenseRecord({ expenseTypeId: 't1', expenseName: 'A', amountCents: 0 }, 'u1')).toBeNull();
  });
});
