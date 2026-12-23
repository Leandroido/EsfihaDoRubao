import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setDocMock, docMock } = vi.hoisted(() => ({
  setDocMock: vi.fn(),
  docMock: vi.fn((_db, col, id) => `${col}/${id}`),
}));

vi.mock('firebase/firestore', () => ({
  setDoc: setDocMock,
  doc: docMock,
  onSnapshot: vi.fn(),
  serverTimestamp: vi.fn(() => 'TS'),
}));

vi.mock('./firebaseConfig', () => ({ db: {}, timestampToIso: () => '2026-12-21T00:00:00.000Z' }));

import { saveStoreSettings } from './storeSettingsService';

describe('storeSettingsService', () => {
  beforeEach(() => {
    setDocMock.mockReset().mockResolvedValue(undefined);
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
    }));
  });
});
