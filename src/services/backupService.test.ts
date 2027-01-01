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
  startAfterMock,
} = vi.hoisted(() => ({
  batchSetMock: vi.fn(),
  batchUpdateMock: vi.fn(),
  batchCommitMock: vi.fn(async () => undefined),
  getDocMock: vi.fn(),
  getDocsMock: vi.fn(),
  setDocMock: vi.fn(async () => undefined),
  updateDocMock: vi.fn(async () => undefined),
  limitMock: vi.fn((n: number) => ({ type: 'limit', n })),
  startAfterMock: vi.fn((cursor: unknown) => ({ type: 'startAfter', cursor })),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  documentId: vi.fn(() => '__name__'),
  getDoc: getDocMock,
  getDocs: getDocsMock,
  limit: limitMock,
  orderBy: vi.fn((field: unknown) => ({ type: 'orderBy', field })),
  query: vi.fn((base: { name?: string; col?: string }, ...parts: unknown[]) => ({
    name: base?.name ?? base?.col,
    col: base?.name ?? base?.col,
    parts,
  })),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  setDoc: setDocMock,
  startAfter: startAfterMock,
  Timestamp: { fromDate: vi.fn((d: Date) => ({ __ts: d.toISOString() })) },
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
      packagingRules: [],
      products: [],
      deliveryZones: [],
      customers: [],
      purchaseNotes: [],
      ingredientPriceHistory: [],
      orders: [],
      staffMembers: [],
      dailyStaff: [],
      storeSettings: null,
      invitedUsers: [],
    },
  };
}

describe('backupService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exporta todas as coleções por partes via cursor sem teto de 500 itens', async () => {
    const manyProducts = Array.from({ length: 500 }, (_, i) => ({
      id: `p-${i}`,
      data: () => ({ name: `Item ${i}` }),
    }));
    let productsCall = 0;
    getDocsMock.mockImplementation(async (q: { name?: string }) => {
      if (q.name === 'products') {
        productsCall += 1;
        return {
          docs: productsCall === 1 ? manyProducts : [{ id: 'p-500', data: () => ({ name: 'Item 500' }) }],
        };
      }
      return { docs: [] };
    });
    getDocMock.mockResolvedValue({ exists: () => true, data: () => ({ pixKey: 'chave-1' }) });

    const payload = await exportStoreBackup();
    expect(payload.format).toBe('esfiha-do-rubao-backup');
    expect(payload.data.products).toHaveLength(501);
    expect(payload.data.products[500]).toEqual({ id: 'p-500', name: 'Item 500' });
    expect(payload.data.storeSettings).toEqual({ pixKey: 'chave-1' });
    expect(limitMock).toHaveBeenCalledWith(500);
    expect(startAfterMock).toHaveBeenCalled();
  });

  it('importa pedidos em duas etapas, pula despesas órfãs e atualiza mutáveis sem ownerId', async () => {
    getDocsMock.mockImplementation(async (q: { name?: string }) => {
      if (q.name === 'deliveryZones') return { docs: [{ id: 'z1', data: () => ({}) }] };
      if (q.name === 'orders') return { docs: [{ id: 'ord-existing', data: () => ({}) }] };
      if (q.name === 'staffMembers') return { docs: [{ id: 'sm-ok', data: () => ({}) }] };
      return { docs: [] };
    });
    getDocMock.mockResolvedValue({ exists: () => true });

    const payload = makeEmptyPayload();
    payload.data.deliveryZones = [{ id: 'z1', neighborhood: 'Centro', feeCents: 600 }];
    payload.data.dailyStaff = [
      { id: 'ds-ok', operationDate: '2026-12-20', staffMemberId: 'sm-ok', staffName: 'Moto', staffRole: 'motoboy', dailyRateCents: 500, notes: '' },
      { id: 'ds-orphan', operationDate: '2026-12-20', staffMemberId: 'sm-missing', staffName: 'Fantasma', staffRole: 'outros', dailyRateCents: 500, notes: '' },
    ];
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

    const res = await importStoreBackup('admin-1', payload, ['deliveryZones', 'dailyStaff', 'orders', 'storeSettings']);

    expect(res).toEqual({ created: 2, updated: 2, skipped: 2, errors: [] });
    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'deliveryZones', id: 'z1' },
      { neighborhood: 'Centro', feeCents: 600, active: true, updatedAt: 'SERVER_TS' },
    );
    expect(batchSetMock).toHaveBeenCalledWith(
      { col: 'dailyStaff', id: '2026-12-20_sm-ok' },
      expect.objectContaining({ staffMemberId: 'sm-ok' }),
    );
    expect(batchSetMock).not.toHaveBeenCalledWith({ col: 'dailyStaff', id: '2026-12-20_sm-missing' }, expect.anything());
    expect(updateDocMock).toHaveBeenCalledWith(
      { col: 'settings', id: 'store' },
      { pixKey: 'nova', pixMerchantName: 'Rubao', pixMerchantCity: 'Caragua', updatedBy: 'admin-1', updatedAt: 'SERVER_TS' },
    );
  });

  it('reaplica motoboyExpenseTypeId, motoboyName e completedAt após criar pedidos no restore', async () => {
    getDocsMock.mockResolvedValue({ docs: [] });
    const payload = makeEmptyPayload();
    const baseItem = [{ productId: 'p1', productName: 'Esfiha', unitPriceCents: 600, quantity: 1, notes: '' }];
    payload.data.orders = [
      { id: 'ord-done', operationDate: '2026-12-20', status: 'concluido', fulfillmentType: 'delivery', items: baseItem, paymentMethod: 'pix', motoboyExpenseTypeId: 'm1', motoboyName: 'João', completedAt: '2026-12-20T22:15:00.000Z' },
      { id: 'ord-out', operationDate: '2026-12-20', status: 'saiu_para_entrega', fulfillmentType: 'delivery', items: baseItem, paymentMethod: 'pix', motoboyExpenseTypeId: 'm2', motoboyName: 'Pedro' },
      { id: 'ord-prep', operationDate: '2026-12-20', status: 'em_preparo', fulfillmentType: 'delivery', items: baseItem, paymentMethod: 'pix', motoboyExpenseTypeId: 'm3', motoboyName: 'Lucas' },
      { id: 'ord-pickup', operationDate: '2026-12-20', status: 'concluido', fulfillmentType: 'retirada', items: baseItem, paymentMethod: 'pix', completedAt: '2026-12-20T21:10:00.000Z' },
    ];

    const res = await importStoreBackup('admin-1', payload, ['orders']);
    expect(res).toEqual({ created: 4, updated: 0, skipped: 0, errors: [] });

    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-done' },
      { status: 'saiu_para_entrega', motoboyExpenseTypeId: 'm1', motoboyName: 'João', updatedAt: 'SERVER_TS' },
    );
    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-done' },
      { status: 'concluido', completedAt: { __ts: '2026-12-20T22:15:00.000Z' }, updatedAt: 'SERVER_TS' },
    );
    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-pickup' },
      { status: 'concluido', completedAt: { __ts: '2026-12-20T21:10:00.000Z' }, updatedAt: 'SERVER_TS' },
    );
    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-out' },
      { status: 'saiu_para_entrega', motoboyExpenseTypeId: 'm2', motoboyName: 'Pedro', updatedAt: 'SERVER_TS' },
    );
    expect(batchUpdateMock).toHaveBeenCalledWith(
      { col: 'orders', id: 'ord-prep' },
      { motoboyExpenseTypeId: 'm3', motoboyName: 'Lucas', updatedAt: 'SERVER_TS' },
    );
  });

  it('importa packagingRules sanitizadas em lote', async () => {
    getDocsMock.mockResolvedValue({ docs: [] });
    const payload = makeEmptyPayload();
    payload.data.packagingRules = [
      { id: 'pkg-1', category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 10, unitCostCents: 140, ingredientId: null, active: true },
      { id: 'pkg-bad', category: 'invalida', name: 'X', maxUnits: 0, unitCostCents: 0 },
    ];
    const res = await importStoreBackup('admin-1', payload, ['packagingRules']);
    expect(res).toEqual({ created: 1, updated: 0, skipped: 1, errors: [] });
    expect(batchSetMock).toHaveBeenCalledWith(
      { col: 'packagingRules', id: 'pkg-1' },
      { category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 10, unitCostCents: 140, ingredientId: null, active: true, ownerId: 'admin-1', createdAt: 'SERVER_TS', updatedAt: 'SERVER_TS' },
    );
  });
});
