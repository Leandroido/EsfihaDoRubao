import { describe, expect, it, vi } from 'vitest';

const { addDocMock, updateDocMock, deleteDocMock, getDocsMock } = vi.hoisted(() => ({
  addDocMock: vi.fn(async () => ({ id: 'de-1' })),
  updateDocMock: vi.fn(async () => undefined),
  deleteDocMock: vi.fn(async () => undefined),
  getDocsMock: vi.fn(async () => ({
    docs: [{
      id: 'de-1',
      data: () => ({
        operationDate: '2026-12-27', expenseTypeId: 'e1', expenseName: 'Motoboy',
        expenseRole: 'motoboy', amountCents: 8000, notes: '', ownerId: 'u1', createdAt: 't1', updatedAt: 't1',
      }),
    }],
  })),
}));

vi.mock('firebase/firestore', () => ({
  addDoc: addDocMock,
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  deleteDoc: deleteDocMock,
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ name, id })),
  documentId: vi.fn(() => '__name__'),
  getDocs: getDocsMock,
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  startAfter: vi.fn(),
  updateDoc: updateDocMock,
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'admin@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { createDailyExpense, deleteDailyExpense, fetchDailyExpensesByRange, updateDailyExpense } from './dailyExpenseService';

describe('dailyExpenseService', () => {
  it('busca, cria, atualiza e exclui gastos do dia', async () => {
    const items = await fetchDailyExpensesByRange('2026-12-01', '2026-12-31');
    expect(items).toHaveLength(1);
    expect(items[0].amountCents).toBe(8000);

    const id = await createDailyExpense('u1', {
      operationDate: '2026-12-27', expenseTypeId: 'e1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: 8000, notes: '',
    });
    expect(id).toBe('de-1');

    await updateDailyExpense('de-1', { expenseName: 'Motoboy', expenseRole: 'motoboy', amountCents: 9000, notes: 'Hora extra' });
    await deleteDailyExpense('de-1');

    expect(addDocMock).toHaveBeenCalledTimes(1);
    expect(updateDocMock).toHaveBeenCalledTimes(1);
    expect(deleteDocMock).toHaveBeenCalledTimes(1);
  });
});
