import { describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';

const getDocFromServerMock = vi.hoisted(() => vi.fn());

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDocFromServer: getDocFromServerMock,
}));

vi.mock('./firebaseConfig', () => ({
  db: { app: { options: { projectId: 'proj-test' } } },
}));

vi.mock('./firebaseOptionsResolver', () => ({
  resolveFirestoreDatabaseId: vi.fn(() => 'db-test'),
}));

import { collectOrderErrorDiagnostics } from './orderErrorDiagnostics';

describe('collectOrderErrorDiagnostics', () => {
  it('coleta claims do token e estado de invitedUsers no servidor sem expor PII', async () => {
    getDocFromServerMock.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ active: true, role: 'atendente' }),
    });
    const fakeUser = {
      uid: 'uid-1',
      email: 'User@Example.com',
      getIdTokenResult: vi.fn(async () => ({
        signInProvider: 'google.com',
        claims: { email: 'user@example.com', email_verified: true },
      })),
    } as unknown as User;

    const diag = await collectOrderErrorDiagnostics(
      {
        channel: '99', paymentMethod: '99', fulfillmentType: 'delivery', status: 'em_preparo',
        operationDate: '2026-12-28', orderNumber: '1100-01',
        subtotalCents: 1000, deliveryFeeCents: 500, discountCents: 1000,
        appNetProfitCents: 1000, totalCents: 500, changeForCents: null, changeDueCents: 0,
        items: [{ productId: 'p1', productName: 'Esfiha', unitPriceCents: 1000, quantity: 1, isGift: false, notes: '' }],
        address: { street: 'Rua A', number: '1', neighborhood: 'Centro', complement: '' },
        customerName: 'Nome Privado', customerPhone: '', notes: '', ownerId: 'uid-1',
      },
      fakeUser,
      { code: 'permission-denied', message: 'Missing or insufficient permissions.' },
    );

    expect(diag.errorCode).toBe('permission-denied');
    expect(diag.firebaseTarget).toEqual({ projectId: 'proj-test', databaseId: 'db-test' });
    expect(diag.tokenClaims).toEqual({
      signInProvider: 'google.com', emailVerified: true, emailMatches: true, emailIsLower: true,
    });
    expect(diag.invitedUserServer).toEqual({ exists: true, active: true, role: 'atendente', hasActiveBool: true });
    expect(JSON.stringify(diag)).not.toContain('Nome Privado');
    expect(JSON.stringify(diag)).not.toContain('Rua A');
  });
});
