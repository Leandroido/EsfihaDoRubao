import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getDocsMock,
  onSnapshotMock,
  runTransactionMock,
  txGetMock,
  txUpdateMock,
} = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  onSnapshotMock: vi.fn(),
  runTransactionMock: vi.fn(),
  txGetMock: vi.fn(),
  txUpdateMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  documentId: vi.fn(() => '__name__'),
  getDocs: getDocsMock,
  limit: vi.fn((n: number) => ({ limit: n })),
  onSnapshot: onSnapshotMock,
  orderBy: vi.fn((field: string, dir: string) => ({ orderBy: field, dir })),
  query: vi.fn((col: { name: string }) => ({ name: col.name })),
  runTransaction: runTransactionMock,
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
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
  incrementMotoboyExpenseById,
  subscribeDailyMotoboysByDate,
} from './dailyExpenseOps';

describe('dailyExpenseOps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runTransactionMock.mockImplementation(async (_db: unknown, fn: (tx: { get: typeof txGetMock; update: typeof txUpdateMock }) => Promise<void>) => {
      await fn({ get: txGetMock, update: txUpdateMock });
    });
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
          { id: 'd2', data: () => ({ operationDate: '2026-12-27', expenseTypeId: 'm2', expenseName: 'Motoboy B', expenseRole: 'motoboy', amountCents: 0, notes: '', ownerId: 'u1' }) },
          { id: 'd1', data: () => ({ operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy A', expenseRole: 'motoboy', amountCents: 700, notes: '', ownerId: 'u1' }) },
        ],
      });
      return vi.fn();
    });

    const onData = vi.fn();
    subscribeDailyMotoboysByDate('2026-12-27', onData, vi.fn());
    expect(onData).toHaveBeenCalledTimes(1);
    expect(onData.mock.calls[0][0].map((e: { expenseName: string }) => e.expenseName)).toEqual(['Motoboy A', 'Motoboy B']);
  });

  it('incrementa o valor existente (inclusive a partir de zero) via transação', async () => {
    txGetMock.mockResolvedValue({ exists: () => true, data: () => ({ amountCents: 0 }) });
    await incrementMotoboyExpenseById('exp-1', 700);
    expect(txUpdateMock).toHaveBeenCalledWith(
      { col: 'dailyExpenses', id: 'exp-1' },
      { amountCents: 700, updatedAt: 'SERVER_TS' },
    );

    txUpdateMock.mockClear();
    txGetMock.mockResolvedValue({ exists: () => true, data: () => ({ amountCents: 1400 }) });
    await incrementMotoboyExpenseById('exp-1', 600);
    expect(txUpdateMock).toHaveBeenCalledWith(
      { col: 'dailyExpenses', id: 'exp-1' },
      { amountCents: 2000, updatedAt: 'SERVER_TS' },
    );
  });
});
