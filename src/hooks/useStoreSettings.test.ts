import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { saveMock, subscribeMock } = vi.hoisted(() => ({
  saveMock: vi.fn(),
  subscribeMock: vi.fn(),
}));

vi.mock('@/src/services/storeSettingsService', () => ({
  saveStoreSettings: saveMock,
  subscribeStoreSettings: subscribeMock,
}));

import { useStoreSettings } from './useStoreSettings';

describe('useStoreSettings', () => {
  beforeEach(() => {
    saveMock.mockReset().mockResolvedValue(undefined);
    subscribeMock.mockReset().mockImplementation((onData) => {
      onData({
        pixKey: '12345678900',
        pixMerchantName: 'Esfiha do Rubao',
        pixMerchantCity: 'Caraguatatuba',
        updatedBy: 'u1',
        updatedAt: '2026-12-21T00:00:00.000Z',
      });
      return vi.fn();
    });
  });

  it('carrega configurações Pix e permite atualização válida', async () => {
    const { result } = renderHook(() => useStoreSettings('u1', true));
    expect(result.current.settings?.pixKey).toBe('12345678900');

    let err: string | null = null;
    await act(async () => {
      err = await result.current.updateSettings({
        pixKey: 'novo@pix.com',
        pixMerchantName: 'Esfiha Rubao',
        pixMerchantCity: 'Caragua',
      });
    });
    expect(err).toBeNull();
    expect(saveMock).toHaveBeenCalledWith('u1', {
      pixKey: 'novo@pix.com',
      pixMerchantName: 'Esfiha Rubao',
      pixMerchantCity: 'Caragua',
    });
  });
});
