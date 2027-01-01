import { describe, expect, it } from 'vitest';
import {
  sanitizeCustomerRecord,
  sanitizeDailyStaffRecord,
  sanitizeStaffMemberRecord,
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

  it('sanitiza membros da equipe e lançamentos diários incluindo legado', () => {
    expect(sanitizeStaffMemberRecord({ name: 'Motoboy', role: 'motoboy', defaultDailyRateCents: 8000, active: true }, 'u1'))
      .toEqual({ name: 'Motoboy', role: 'motoboy', defaultDailyRateCents: 8000, active: true, ownerId: 'u1' });
    expect(sanitizeStaffMemberRecord({ name: 'Apoio', role: 'outros', defaultAmountCents: 5000 }, 'u1'))
      .toEqual({ name: 'Apoio', role: 'ajudante', defaultDailyRateCents: 5000, active: true, ownerId: 'u1' });
    expect(sanitizeStaffMemberRecord({ name: 'A', role: 'motoboy' }, 'u1')).toBeNull();

    expect(sanitizeDailyStaffRecord({
      operationDate: '2026-12-27', staffMemberId: 't1', staffName: 'Motoboy',
      staffRole: 'motoboy', dailyRateCents: 8500, notes: 'Com taxa',
    }, 'u1')).toEqual({
      operationDate: '2026-12-27', staffMemberId: 't1', staffName: 'Motoboy',
      staffRole: 'motoboy', dailyRateCents: 8500, notes: 'Com taxa', ownerId: 'u1',
    });
    expect(sanitizeDailyStaffRecord({
      operationDate: '2026-12-27', expenseTypeId: 't2', expenseName: 'Limpeza',
      expenseRole: 'outros', amountCents: 4000, notes: '',
    }, 'u1')).toEqual({
      operationDate: '2026-12-27', staffMemberId: 't2', staffName: 'Limpeza',
      staffRole: 'ajudante', dailyRateCents: 4000, notes: '', ownerId: 'u1',
    });
    expect(sanitizeDailyStaffRecord({ staffMemberId: 't1', staffName: 'Motoboy', dailyRateCents: 0 }, 'u1')).toMatchObject({ dailyRateCents: 0 });
    expect(sanitizeDailyStaffRecord({ staffMemberId: 't1', staffName: 'A', dailyRateCents: 0 }, 'u1')).toBeNull();
  });
});
