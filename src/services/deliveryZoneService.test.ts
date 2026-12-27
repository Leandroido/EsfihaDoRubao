import { describe, expect, it, vi } from 'vitest';

const { addDocMock, updateDocMock, deleteDocMock } = vi.hoisted(() => ({
  addDocMock: vi.fn(async () => ({ id: 'zone-1' })),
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
  where: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'u1', email: 'test@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { createDeliveryZone, deleteDeliveryZone, toggleDeliveryZoneActive, updateDeliveryZone } from './deliveryZoneService';

describe('deliveryZoneService', () => {
  it('cria, edita, alterna disponibilidade e exclui taxa de entrega', async () => {
    const id = await createDeliveryZone('u1', { neighborhood: 'Centro', feeCents: 700, active: true });
    expect(id).toBe('zone-1');
    await updateDeliveryZone('zone-1', { neighborhood: 'Centro Sul', feeCents: 900, active: true });
    await toggleDeliveryZoneActive('zone-1', false);
    await deleteDeliveryZone('zone-1');
    expect(addDocMock).toHaveBeenCalledTimes(1);
    expect(updateDocMock).toHaveBeenCalledTimes(2);
    expect(deleteDocMock).toHaveBeenCalledWith({ name: 'deliveryZones', id: 'zone-1' });
  });
});
