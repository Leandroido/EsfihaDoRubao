import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDocsMock, onSnapshotMock } = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  onSnapshotMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  documentId: vi.fn(() => '__name__'),
  getDocs: getDocsMock,
  limit: vi.fn((n: number) => ({ limit: n })),
  onSnapshot: onSnapshotMock,
  orderBy: vi.fn((field: string, dir: string) => ({ orderBy: field, dir })),
  query: vi.fn((col: { name: string }) => ({ name: col.name })),
  startAfter: vi.fn(),
  where: vi.fn((field: string, op: string, val: unknown) => ({ field, op, val })),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'user@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => (typeof v === 'string' ? v : '2026-12-26T12:00:00Z'),
}));

import {
  fetchLatestDailyExpensesBefore,
  subscribeDailyMotoboysByDate,
} from './dailyExpenseOps';

describe('dailyExpenseOps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retorna apenas os lançamentos da data mais recente anterior à informada', async () => {
    getDocsMock.mockResolvedValue({
      empty: false,
      docs: [
        { id: 'd1', data: () => ({ operationDate: '2026-12-26', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 8000, notes: '', ownerId: 'u1' }) },
        { id: 'd2', data: () => ({ operationDate: '2026-12-25', expenseTypeId: 'a1', expenseName: 'Atendente', expenseRole: 'atendente', amountCents: 9000, notes: '', ownerId: 'u1' }) },
      ],
    });

    const latest = await fetchLatestDailyExpensesBefore('2026-12-27');
    expect(latest?.dateIso).toBe('2026-12-26');
    expect(latest?.entries).toHaveLength(1);
    expect(latest?.entries[0].id).toBe('d1');
  });

  it('assina e ordena motoboys do dia por nome', () => {
    onSnapshotMock.mockImplementation((_q: unknown, cb: (snap: unknown) => void) => {
      cb({
        docs: [
          { id: 'd2', data: () => ({ operationDate: '2026-12-27', expenseTypeId: 'm2', expenseName: 'Motoboy B', expenseRole: 'motoboy', amountCents: 8000, notes: '', ownerId: 'u1' }) },
          { id: 'd1', data: () => ({ operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy A', expenseRole: 'motoboy', amountCents: 8000, notes: '', ownerId: 'u1' }) },
        ],
      });
      return vi.fn();
    });

    const onData = vi.fn();
    subscribeDailyMotoboysByDate('2026-12-27', onData, vi.fn());
    expect(onData).toHaveBeenCalledTimes(1);
    expect(onData.mock.calls[0][0].map((e: { expenseName: string }) => e.expenseName)).toEqual(['Motoboy A', 'Motoboy B']);
  });
});
