import { describe, expect, it, vi } from 'vitest';

const whereMock = vi.fn((field: string, op: string, value: unknown) => ({ field, op, value }));
const queryMock = vi.fn((...args: unknown[]) => ({ args }));
const collectionMock = vi.fn((_db: unknown, name: string) => ({ name }));
const subscribeMock = vi.fn((..._args: unknown[]) => vi.fn());

vi.mock('firebase/firestore', () => ({
  addDoc: vi.fn(),
  collection: (...args: unknown[]) => collectionMock(...(args as [unknown, string])),
  deleteDoc: vi.fn(),
  doc: vi.fn(),
  orderBy: vi.fn(),
  query: (...args: unknown[]) => queryMock(...args),
  serverTimestamp: vi.fn(),
  updateDoc: vi.fn(),
  where: (...args: unknown[]) => whereMock(...(args as [string, string, unknown])),
}));

vi.mock('./firebaseConfig', () => ({ db: {}, timestampToIso: (v: unknown) => String(v ?? '') }));
vi.mock('./firestoreLivePagination', () => ({
  subscribeChunkedQuery: (...args: unknown[]) => subscribeMock(...args),
}));
vi.mock('./firestorePagination', () => ({ fetchAllPaginated: vi.fn(async () => []) }));

import { subscribeDailyStaffByDate } from './dailyStaffService';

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
});
