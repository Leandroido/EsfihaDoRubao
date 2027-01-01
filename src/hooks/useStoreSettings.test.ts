import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { saveMock, subscribeMock, openShiftMock, closeShiftMock } = vi.hoisted(() => ({
  saveMock: vi.fn(),
  subscribeMock: vi.fn(),
  openShiftMock: vi.fn(),
  closeShiftMock: vi.fn(),
}));

vi.mock('@/src/services/storeSettingsService', () => ({
  saveStoreSettings: saveMock,
  subscribeStoreSettings: subscribeMock,
  openOperationalShift: openShiftMock,
  closeOperationalShift: closeShiftMock,
}));

import { useStoreSettings } from './useStoreSettings';

describe('useStoreSettings', () => {
  beforeEach(() => {
    saveMock.mockReset().mockResolvedValue(undefined);
    openShiftMock.mockReset().mockResolvedValue(undefined);
    closeShiftMock.mockReset().mockResolvedValue(undefined);
    subscribeMock.mockReset().mockImplementation((onData) => {
      onData({
        pixKey: '12345678900',
        pixMerchantName: 'Esfiha do Rubao',
        pixMerchantCity: 'Caraguatatuba',
        activeOperationDate: null,
        shiftStatus: 'closed',
        shiftOpenedAt: null,
        updatedBy: 'u1',
        updatedAt: '2026-12-21T00:00:00.000Z',
      });
      return vi.fn();
    });
  });

  it('carrega configurações Pix e permite atualização válida', async () => {
    const { result } = renderHook(() => useStoreSettings('u1', true));
    expect(result.current.settings?.pixKey).toBe('12345678900');
    expect(result.current.shiftStatus).toBe('closed');
    expect(result.current.activeOperationDate).toBeNull();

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

  it('abre e fecha o turno operacional validando formato YYYY-MM-DD', async () => {
    const { result } = renderHook(() => useStoreSettings('admin-1', true));

    let invalidErr: string | null = null;
    await act(async () => {
      invalidErr = await result.current.openShift('data-invalida');
    });
    expect(invalidErr).toMatch(/YYYY-MM-DD/);
    expect(openShiftMock).not.toHaveBeenCalled();

    let openErr: string | null = null;
    await act(async () => {
      openErr = await result.current.openShift('2026-12-31');
    });
    expect(openErr).toBeNull();
    expect(openShiftMock).toHaveBeenCalledWith('2026-12-31', 'admin-1');

    let closeErr: string | null = null;
    await act(async () => {
      closeErr = await result.current.closeShift();
    });
    expect(closeErr).toBeNull();
    expect(closeShiftMock).toHaveBeenCalledWith('admin-1');
  });
});
