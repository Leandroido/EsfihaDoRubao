import { describe, expect, it } from 'vitest';
import {
  buildDailyStaffPayload,
  buildStaffMemberPayload,
  mapFirestoreDocToDailyStaff,
  mapFirestoreDocToStaffMember,
} from './staffMapper';

const ts = (v: unknown) => (typeof v === 'string' ? v : '2026-12-21T12:00:00.000Z');

describe('staffMapper', () => {
  it('monta payload sanitizado de StaffMember e mapeia documento do Firestore', () => {
    const payload = buildStaffMemberPayload({
      name: '  João Silva  ',
      role: 'esfiheiro',
      defaultDailyRateCents: 12050.9,
      active: true,
    });
    expect(payload).toEqual({
      name: 'João Silva',
      role: 'esfiheiro',
      defaultDailyRateCents: 12050,
      active: true,
    });

    const mapped = mapFirestoreDocToStaffMember('m1', {
      name: 'Maria',
      role: 'outros',
      defaultDailyRateCents: 7500,
      active: true,
      ownerId: 'u1',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
    }, ts);
    expect(mapped.id).toBe('m1');
    expect(mapped.role).toBe('ajudante');
    expect(mapped.defaultDailyRateCents).toBe(7500);
  });

  it('monta payload sanitizado de DailyStaff e mapeia documento do Firestore', () => {
    const payload = buildDailyStaffPayload({
      operationDate: '2026-12-21',
      staffMemberId: ' m1 ',
      staffName: '  Carlos  ',
      staffRole: 'motoboy',
      dailyRateCents: 8000,
      notes: '  Turno noite  ',
    });
    expect(payload).toEqual({
      operationDate: '2026-12-21',
      staffMemberId: 'm1',
      staffName: 'Carlos',
      staffRole: 'motoboy',
      dailyRateCents: 8000,
      notes: 'Turno noite',
      active: true,
    });

    const mapped = mapFirestoreDocToDailyStaff('e1', {
      operationDate: '2026-12-21',
      staffMemberId: 'm1',
      staffName: 'Carlos',
      staffRole: 'outros',
      dailyRateCents: 8000,
      notes: '',
      ownerId: 'u1',
    }, ts);
    expect(mapped.id).toBe('e1');
    expect(mapped.staffRole).toBe('ajudante');
    expect(mapped.active).toBe(true);

    const inactive = mapFirestoreDocToDailyStaff('e2', {
      operationDate: '2026-12-21',
      staffMemberId: 'm2',
      staffName: 'Pedro',
      staffRole: 'esfiheiro',
      dailyRateCents: 9000,
      notes: 'Saiu cedo',
      active: false,
      ownerId: 'u1',
    }, ts);
    expect(inactive.active).toBe(false);
  });
});
