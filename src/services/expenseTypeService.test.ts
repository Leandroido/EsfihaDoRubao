import { describe, expect, it, vi } from 'vitest';

const { addDocMock, updateDocMock, deleteDocMock } = vi.hoisted(() => ({
  addDocMock: vi.fn(async () => ({ id: 'exp-1' })),
  updateDocMock: vi.fn(async () => undefined),
  deleteDocMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  addDoc: addDocMock,
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  deleteDoc: deleteDocMock,
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ name, id })),
  documentId: vi.fn(() => '__name__'),
  getDocs: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  startAfter: vi.fn(),
  updateDoc: updateDocMock,
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'admin@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { createExpenseType, deleteExpenseType, toggleExpenseTypeActive, updateExpenseType } from './expenseTypeService';

describe('expenseTypeService', () => {
  it('cria, atualiza, alterna status e exclui tipo de gasto', async () => {
    const id = await createExpenseType('u1', {
      name: 'Motoboy',
      role: 'motoboy',
      defaultAmountCents: 8000,
      active: true,
    });
    expect(id).toBe('exp-1');
    expect(addDocMock).toHaveBeenCalledTimes(1);

    await updateExpenseType('exp-1', {
      name: 'Motoboy Noturno',
      role: 'motoboy',
      defaultAmountCents: 9000,
      active: true,
    });
    await toggleExpenseTypeActive('exp-1', false);
    await deleteExpenseType('exp-1');

    expect(updateDocMock).toHaveBeenCalledTimes(2);
    expect(deleteDocMock).toHaveBeenCalledTimes(1);
  });
});
