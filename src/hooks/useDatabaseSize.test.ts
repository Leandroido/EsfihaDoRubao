import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupPayload } from '@/src/types/backup';
import {
  buildDatabaseSizeInfo,
  clearStoredDatabaseSize,
  saveStoredDatabaseSize,
} from '@/src/utils/databaseSizeCalculator';
import * as dbSizeService from '@/src/services/databaseSizeService';
import { useDatabaseSize } from './useDatabaseSize';

const MOCK_INFO = buildDatabaseSizeInfo(10240, 15, Date.now() - 1000);

const SAMPLE_PAYLOAD: BackupPayload = {
  format: 'esfiha-do-rubao-backup',
  version: 1,
  exportedAt: '2026-12-29T10:00:00.000Z',
  data: {
    measurementUnits: [],
    unitConversions: [],
    ingredients: [],
    packagingRules: [],
    products: [{ id: 'p1' }],
    deliveryZones: [],
    customers: [],
    staffMembers: [],
    dailyStaff: [],
    purchaseNotes: [],
    ingredientPriceHistory: [],
    orders: [],
    storeSettings: null,
    invitedUsers: [],
  },
};

describe('useDatabaseSize', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearStoredDatabaseSize();
  });

  it('inicia com dados em cache válidos sem disparar nova consulta', () => {
    saveStoredDatabaseSize(MOCK_INFO);
    const fetchSpy = vi.spyOn(dbSizeService, 'fetchDatabaseSize');

    const { result } = renderHook(() => useDatabaseSize(true));

    expect(result.current.data?.sizeBytes).toBe(10240);
    expect(result.current.isCached).toBe(true);
    expect(result.current.loading).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('busca dados automaticamente no mount se o cache estiver vazio', async () => {
    vi.spyOn(dbSizeService, 'fetchDatabaseSize').mockResolvedValue(MOCK_INFO);

    const { result } = renderHook(() => useDatabaseSize(true));

    await waitFor(() => {
      expect(result.current.data?.totalDocuments).toBe(15);
      expect(result.current.loading).toBe(false);
    });
  });

  it('não busca automaticamente quando autoFetch é falso', () => {
    const fetchSpy = vi.spyOn(dbSizeService, 'fetchDatabaseSize');

    const { result } = renderHook(() => useDatabaseSize(false));

    expect(result.current.data).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('recalcula dados sob demanda com recalculate()', async () => {
    saveStoredDatabaseSize(MOCK_INFO);
    const updatedInfo = buildDatabaseSizeInfo(20480, 25);
    const fetchSpy = vi.spyOn(dbSizeService, 'fetchDatabaseSize').mockResolvedValue(updatedInfo);

    const { result } = renderHook(() => useDatabaseSize(true));

    await act(async () => {
      await result.current.recalculate();
    });

    expect(fetchSpy).toHaveBeenCalledWith(true);
    expect(result.current.data?.sizeBytes).toBe(20480);
    expect(result.current.data?.totalDocuments).toBe(25);
  });

  it('trata erro de recálculo definindo mensagem de erro amigável', async () => {
    vi.spyOn(dbSizeService, 'fetchDatabaseSize').mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useDatabaseSize(true));

    await waitFor(() => {
      expect(result.current.error).toMatch(/Não foi possível calcular/i);
      expect(result.current.loading).toBe(false);
    });
  });

  it('sincroniza dados a partir de um BackupPayload via syncFromPayload', () => {
    const { result } = renderHook(() => useDatabaseSize(false));

    act(() => {
      result.current.syncFromPayload(SAMPLE_PAYLOAD);
    });

    expect(result.current.data?.totalDocuments).toBe(1);
    expect(result.current.error).toBeNull();
  });
});
