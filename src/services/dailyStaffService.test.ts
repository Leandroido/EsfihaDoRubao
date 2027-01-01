import { describe, expect, it, vi } from 'vitest';

const docMock = vi.fn((_db: unknown, col: string, id: string) => ({ col, id }));
const setDocMock = vi.fn(async () => undefined);
const whereMock = vi.fn((field: string, op: string, value: unknown) => ({ field, op, value }));
const queryMock = vi.fn((...args: unknown[]) => ({ args }));
const collectionMock = vi.fn((_db: unknown, name: string) => ({ name }));
const subscribeMock = vi.fn((..._args: unknown[]) => vi.fn());

vi.mock('firebase/firestore', () => ({
  collection: (...args: unknown[]) => collectionMock(...(args as [unknown, string])),
  deleteDoc: vi.fn(),
  doc: (...args: unknown[]) => docMock(...(args as [unknown, string, string])),
  orderBy: vi.fn(),
  query: (...args: unknown[]) => queryMock(...args),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  setDoc: (...args: unknown[]) => setDocMock(...(args as [])),
  updateDoc: vi.fn(),
  where: (...args: unknown[]) => whereMock(...(args as [string, string, unknown])),
}));

vi.mock('./firebaseConfig', () => ({ db: {}, timestampToIso: (v: unknown) => String(v ?? '') }));
vi.mock('./firestoreLivePagination', () => ({
  subscribeChunkedQuery: (...args: unknown[]) => subscribeMock(...args),
}));
vi.mock('./firestorePagination', () => ({ fetchAllPaginated: vi.fn(async () => []) }));

import { buildDailyStaffDocId, createDailyStaff, subscribeDailyStaffByDate } from './dailyStaffService';

describe('dailyStaffService', () => {
  it('inclui obrigatoriamente where staffRole == motoboy para atendentes', () => {
    whereMock.mockClear();
    subscribeDailyStaffByDate('2026-12-31', vi.fn(), vi.fn(), false);
    expect(collectionMock).toHaveBeenCalledWith({}, 'dailyStaff');
    expect(whereMock).toHaveBeenCalledWith('operationDate', '==', '2026-12-31');
    expect(whereMock).toHaveBeenCalledWith('staffRole', '==', 'motoboy');
  });

  it('consulta todos os cargos da data quando usuario e admin', () => {
    whereMock.mockClear();
    subscribeDailyStaffByDate('2026-12-31', vi.fn(), vi.fn(), true);
    expect(whereMock).toHaveBeenCalledWith('operationDate', '==', '2026-12-31');
    expect(whereMock).not.toHaveBeenCalledWith('staffRole', '==', 'motoboy');
  });

  it('gera ID determinístico ${operationDate}_${staffMemberId} ao criar lançamento na equipe do dia', async () => {
    docMock.mockClear();
    setDocMock.mockClear();

    expect(buildDailyStaffDocId(' 2026-12-31 ', ' staff-1 ')).toBe('2026-12-31_staff-1');

    const createdId = await createDailyStaff('admin-1', {
      operationDate: '2026-12-31',
      staffMemberId: 'staff-1',
      staffName: 'Lucas',
      staffRole: 'motoboy',
      dailyRateCents: 9000,
      notes: '',
    });

    expect(createdId).toBe('2026-12-31_staff-1');
    expect(docMock).toHaveBeenCalledWith({}, 'dailyStaff', '2026-12-31_staff-1');
    expect(setDocMock).toHaveBeenCalledWith(
      { col: 'dailyStaff', id: '2026-12-31_staff-1' },
      expect.objectContaining({
        operationDate: '2026-12-31',
        staffMemberId: 'staff-1',
        ownerId: 'admin-1',
        createdAt: 'SERVER_TS',
        updatedAt: 'SERVER_TS',
      }),
    );
  });
});
