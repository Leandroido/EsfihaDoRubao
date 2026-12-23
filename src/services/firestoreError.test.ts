import { describe, expect, it, vi } from 'vitest';

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'rubao@example.com', emailVerified: true, isAnonymous: false, tenantId: null, providerData: [] } },
}));

import { handleFirestoreError, OperationType } from './firestoreError';

describe('firestoreError', () => {
  it('lança erro JSON estruturado com operação, caminho e authInfo', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => handleFirestoreError(new Error('permission-denied'), OperationType.CREATE, 'orders')).toThrow();
    try {
      handleFirestoreError(new Error('denied'), OperationType.LIST, 'products');
    } catch (err) {
      const parsed = JSON.parse((err as Error).message) as { operationType: string; path: string; authInfo: { userId: string } };
      expect(parsed.operationType).toBe('list');
      expect(parsed.path).toBe('products');
      expect(parsed.authInfo.userId).toBe('u1');
    }
    spy.mockRestore();
  });
});
