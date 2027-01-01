import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setDocMock, docMock, onSnapshotMock } = vi.hoisted(() => ({
  setDocMock: vi.fn(),
  docMock: vi.fn((_db, col, id) => `${col}/${id}`),
  onSnapshotMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  setDoc: setDocMock,
  doc: docMock,
  onSnapshot: onSnapshotMock,
  serverTimestamp: vi.fn(() => 'TS'),
}));

vi.mock('./firebaseConfig', () => ({
  db: {},
  timestampToIso: (v: unknown) => (v === 'TS_OPEN' ? '2026-12-31T18:00:00.000Z' : '2026-12-21T00:00:00.000Z'),
}));

import {
  closeOperationalShift,
  openOperationalShift,
  saveStoreSettings,
  subscribeStoreSettings,
} from './storeSettingsService';

describe('storeSettingsService', () => {
  beforeEach(() => {
    setDocMock.mockReset().mockResolvedValue(undefined);
    onSnapshotMock.mockReset();
  });

  it('salva configurações Pix truncadas aos limites do EMV', async () => {
    await saveStoreSettings('admin-1', {
      pixKey: '  12345678900  ',
      pixMerchantName: 'Esfiha do Rubao Caraguatatuba SP Extra',
      pixMerchantCity: 'Caraguatatuba Litoral Norte',
    });

    expect(setDocMock).toHaveBeenCalledWith('settings/store', expect.objectContaining({
      pixKey: '12345678900',
      pixMerchantName: 'Esfiha do Rubao Caraguata',
      pixMerchantCity: 'Caraguatatuba L',
      updatedBy: 'admin-1',
    }), { merge: true });
  });

  it('salva endereço da loja e parâmetros opcionais de cozinha/entrega', async () => {
    await saveStoreSettings('admin-1', {
      pixKey: '',
      pixMerchantName: '',
      pixMerchantCity: '',
      storeAddress: '  Rua A, 10  ',
      basePrepMinutes: 12,
      kitchenCapacityPerMin: 2.5,
      defaultDeliveryMinutes: 18,
      esfihasPerTray: 16,
      ovenTrayCapacity: 5,
      trayPrepMinutes: 15,
      prepStaffCount: 2,
      ovenBakeMinutes: 8,
      packagingMinutes: 4,
    });

    expect(setDocMock).toHaveBeenCalledWith('settings/store', expect.objectContaining({
      storeAddress: 'Rua A, 10',
      basePrepMinutes: 12,
      kitchenCapacityPerMin: 2.5,
      defaultDeliveryMinutes: 18,
      esfihasPerTray: 16,
      ovenTrayCapacity: 5,
      trayPrepMinutes: 15,
      prepStaffCount: 2,
      ovenBakeMinutes: 8,
      packagingMinutes: 4,
      updatedBy: 'admin-1',
    }), { merge: true });
  });

  it('assina configurações aplicando padrão closed e mapeando campos do turno operacional', () => {
    const onData = vi.fn();
    onSnapshotMock.mockImplementation((_ref, cb) => {
      cb({
        exists: () => true,
        data: () => ({ pixKey: 'k1', pixMerchantName: 'Loja', pixMerchantCity: 'City', updatedBy: 'u1' }),
      });
      cb({
        exists: () => true,
        data: () => ({
          pixKey: 'k1',
          pixMerchantName: 'Loja',
          pixMerchantCity: 'City',
          activeOperationDate: '2026-12-31',
          shiftStatus: 'open',
          shiftOpenedAt: 'TS_OPEN',
          updatedBy: 'u1',
        }),
      });
      return vi.fn();
    });

    subscribeStoreSettings(onData, vi.fn());

    expect(onData).toHaveBeenNthCalledWith(1, expect.objectContaining({
      activeOperationDate: null,
      shiftStatus: 'closed',
      shiftOpenedAt: null,
    }));
    expect(onData).toHaveBeenNthCalledWith(2, expect.objectContaining({
      activeOperationDate: '2026-12-31',
      shiftStatus: 'open',
      shiftOpenedAt: '2026-12-31T18:00:00.000Z',
    }));
  });

  it('abre e fecha o turno operacional via merge: true e valida formato da data', async () => {
    await expect(openOperationalShift('31/12/2026', 'admin-1')).rejects.toThrow(/Data operacional inválida/);
    expect(setDocMock).not.toHaveBeenCalled();

    await openOperationalShift('2026-12-31', 'admin-1');
    expect(setDocMock).toHaveBeenCalledWith('settings/store', {
      activeOperationDate: '2026-12-31',
      shiftStatus: 'open',
      shiftOpenedAt: 'TS',
      updatedBy: 'admin-1',
      updatedAt: 'TS',
    }, { merge: true });

    await closeOperationalShift('admin-1');
    expect(setDocMock).toHaveBeenLastCalledWith('settings/store', {
      activeOperationDate: null,
      shiftStatus: 'closed',
      shiftOpenedAt: null,
      updatedBy: 'admin-1',
      updatedAt: 'TS',
    }, { merge: true });
  });
});
