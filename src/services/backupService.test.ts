import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  batchSetMock,
  batchUpdateMock,
  batchCommitMock,
  getDocMock,
  getDocsMock,
  setDocMock,
  updateDocMock,
  limitMock,
} = vi.hoisted(() => ({
  batchSetMock: vi.fn(),
  batchUpdateMock: vi.fn(),
  batchCommitMock: vi.fn(async () => undefined),
  getDocMock: vi.fn(),
  getDocsMock: vi.fn(),
  setDocMock: vi.fn(async () => undefined),
  updateDocMock: vi.fn(async () => undefined),
  limitMock: vi.fn((n: number) => ({ type: 'limit', n })),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDoc: getDocMock,
  getDocs: getDocsMock,
  limit: limitMock,
  query: vi.fn((col: { name: string }) => ({ name: col.name })),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  setDoc: setDocMock,
  updateDoc: updateDocMock,
  writeBatch: vi.fn(() => ({ set: batchSetMock, update: batchUpdateMock, commit: batchCommitMock })),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'admin-1', email: 'admin@example.com', emailVerified: true, providerData: [] } },
  db: {},
}));

import type { BackupPayload } from '@/src/types/backup';
import { exportStoreBackup, importStoreBackup } from './backupService';

function makeEmptyPayload(): BackupPayload {
  return {
    format: 'esfiha-do-rubao-backup',
    version: 1,
    exportedAt: '2026-12-21T12:00:00.000Z',
    data: {
      measurementUnits: [],
      unitConversions: [],
      ingredients: [],
      products: [],
      deliveryZones: [],
      purchaseNotes: [],
      ingredientPriceHistory: [],
      orders: [],
      storeSettings: null,
      invitedUsers: [],
    },
  };
}

describe('backupService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exporta todas as coleções com limit e settings/store', async () => {
    getDocsMock.mockImplementation(async (q: { name: string }) => ({
      docs: q.name === 'products' ? [{ id: 'p1', data: () => ({ name: 'Carne' }) }] : [],
    }));
    getDocMock.mockResolvedValue({ exists: () => true, data: () => ({ pixKey: 'chave-1' }) });

    const payload = await exportStoreBackup();
    expect(payload.format).toBe('esfiha-do-rubao-backup');
    expect(payload.data.products).toEqual([{ id: 'p1', name: 'Carne' }]);
    expect(payload.data.storeSettings).toEqual({ pixKey: 'chave-1' });
    expect(limitMock).toHaveBeenCalledWith(500);
  });

  it('importa pedidos em duas etapas, atualiza mutáveis sem ownerId e pula existentes imutáveis', async () => {
    getDocsMock.mockImplementation(async (q: { name: string }) => {
      if (q.name === 'deliveryZones') return { docs: [{ id: 'z1', data: () => ({}) }] };
      if (q.name === 'orders') return { docs: [{ id: 'ord-existing', data: () => ({}) }] };
      return { docs: [] };
    });
    getDocMock.mockResolvedValue({ exists: () => true });

    const payload = makeEmptyPayload();
    payload.data.deliveryZones = [{ id: 'z1', neighborhood: 'Centro', feeCents: 600 }];
    payload.data.orders = [
      { id: 'ord-existing', items: [{ productId: 'p1', productName: 'A', unitPriceCents: 500, quantity: 1, notes: '' }] },
      {
        id: 'ord-new',
        orderNumber: '#002',
        operationDate: '2026-12-20',
        status: 'concluido',
        fulfillmentType: 'retirada',
        items: [{ productId: 'p1', productName: 'Esfiha', unitPriceCents: 500, quantity: 2, notes: '' }],
        paymentMethod: 'pix',
      },
    ];
    payload.data.storeSettings = { pixKey: 'nova', pixMerchantName: 'Rubao', pixMerchantCity: 'Caragua' };

    const res = await importStoreBackup('admin-1', payload, ['deliveryZones', 'orders', 'storeSettings']);

    expect(res).toEqual({ created: 1, updated: 2, skipped: 1, errors: [] });
    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'deliveryZones', id: 'z1' },
      { neighborhood: 'Centro', feeCents: 600, active: true, updatedAt: 'SERVER_TS' },
    );
    expect(batchSetMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-new' },
      expect.objectContaining({ status: 'em_preparo', ownerId: 'admin-1', createdAt: 'SERVER_TS', updatedAt: 'SERVER_TS' }),
    );
    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-new' },
      { status: 'concluido', updatedAt: 'SERVER_TS' },
    );
    expect(updateDocMock).toHaveBeenCalledWith(
      { col: 'settings', id: 'store' },
      { pixKey: 'nova', pixMerchantName: 'Rubao', pixMerchantCity: 'Caragua', updatedBy: 'admin-1', updatedAt: 'SERVER_TS' },
    );
  });
});
