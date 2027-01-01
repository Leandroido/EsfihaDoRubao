import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupPayload } from '@/src/types/backup';
import {
  clearStoredDatabaseSize,
  getStoredDatabaseSize,
  saveStoredDatabaseSize,
  buildDatabaseSizeInfo,
} from '@/src/utils/databaseSizeCalculator';
import { exportStoreBackup } from './backupService';
import {
  fetchDatabaseSize,
  updateDatabaseSizeCacheFromPayload,
} from './databaseSizeService';

vi.mock('./backupService', () => ({
  exportStoreBackup: vi.fn(),
}));

const SAMPLE_PAYLOAD: BackupPayload = {
  format: 'esfiha-do-rubao-backup',
  version: 1,
  exportedAt: '2026-12-29T10:00:00.000Z',
  data: {
    measurementUnits: [{ id: 'un' }],
    unitConversions: [],
    ingredients: [{ id: 'ing-1' }],
    packagingRules: [],
    products: [{ id: 'p-1' }, { id: 'p-2' }],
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

describe('databaseSizeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearStoredDatabaseSize();
  });

  it('updateDatabaseSizeCacheFromPayload calcula dados e salva no localStorage', () => {
    const res = updateDatabaseSizeCacheFromPayload(SAMPLE_PAYLOAD);

    expect(res.totalDocuments).toBe(4);
    expect(res.sizeBytes).toBeGreaterThan(0);
    expect(getStoredDatabaseSize()?.totalDocuments).toBe(4);
  });

  it('fetchDatabaseSize retorna valor do cache sem chamar exportStoreBackup quando o cache é recente (< 12h)', async () => {
    const cachedInfo = buildDatabaseSizeInfo(5000, 10, Date.now() - 3600 * 1000);
    saveStoredDatabaseSize(cachedInfo);

    const result = await fetchDatabaseSize(false);

    expect(result.sizeBytes).toBe(5000);
    expect(result.totalDocuments).toBe(10);
    expect(exportStoreBackup).not.toHaveBeenCalled();
  });

  it('fetchDatabaseSize consulta exportStoreBackup e atualiza cache quando não há cache ou quando expirado', async () => {
    vi.mocked(exportStoreBackup).mockResolvedValue(SAMPLE_PAYLOAD);

    const result = await fetchDatabaseSize(false);

    expect(exportStoreBackup).toHaveBeenCalledTimes(1);
    expect(result.totalDocuments).toBe(4);
    expect(getStoredDatabaseSize()?.totalDocuments).toBe(4);
  });

  it('fetchDatabaseSize(true) força consulta ao banco mesmo com cache válido existente', async () => {
    const cachedInfo = buildDatabaseSizeInfo(5000, 10, Date.now() - 60 * 1000);
    saveStoredDatabaseSize(cachedInfo);
    vi.mocked(exportStoreBackup).mockResolvedValue(SAMPLE_PAYLOAD);

    const result = await fetchDatabaseSize(true);

    expect(exportStoreBackup).toHaveBeenCalledTimes(1);
    expect(result.totalDocuments).toBe(4);
  });

  it('propaga erro quando exportStoreBackup falha', async () => {
    vi.mocked(exportStoreBackup).mockRejectedValue(new Error('Erro de conexão com o Firestore'));

    await expect(fetchDatabaseSize(true)).rejects.toThrow('Erro de conexão com o Firestore');
  });
});
