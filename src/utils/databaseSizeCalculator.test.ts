import { beforeEach, describe, expect, it } from 'vitest';
import type { BackupPayload } from '@/src/types/backup';
import {
  DATABASE_SIZE_CACHE_KEY,
  DATABASE_SIZE_CACHE_TTL_MS,
  type DatabaseSizeInfo,
} from '@/src/types/databaseSize';
import {
  buildDatabaseSizeInfo,
  calculatePayloadSizeBytes,
  clearStoredDatabaseSize,
  countPayloadDocuments,
  formatMegabytes,
  formatQuotaPercentage,
  getStoredDatabaseSize,
  isDatabaseSizeCacheValid,
  saveStoredDatabaseSize,
} from './databaseSizeCalculator';

const MOCK_PAYLOAD: BackupPayload = {
  format: 'esfiha-do-rubao-backup',
  version: 1,
  exportedAt: '2026-12-29T10:00:00.000Z',
  data: {
    measurementUnits: [{ id: 'un' }],
    unitConversions: [],
    ingredients: [{ id: 'ing-1' }, { id: 'ing-2' }],
    packagingRules: [],
    products: [{ id: 'p-1' }],
    deliveryZones: [],
    customers: [{ id: 'c-1' }],
    staffMembers: [],
    dailyStaff: [],
    purchaseNotes: [],
    ingredientPriceHistory: [],
    orders: [{ id: 'o-1' }],
    storeSettings: { storeName: 'Rubão' },
    invitedUsers: [],
  },
};

describe('databaseSizeCalculator', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('calculatePayloadSizeBytes e countPayloadDocuments', () => {
    it('calcula o tamanho em bytes do payload serializado', () => {
      const bytes = calculatePayloadSizeBytes(MOCK_PAYLOAD);
      expect(bytes).toBeGreaterThan(50);
    });

    it('retorna 0 em caso de erro na serialização', () => {
      const circular: Record<string, unknown> = {};
      circular.self = circular;
      const invalidPayload = { data: circular } as unknown as BackupPayload;
      expect(calculatePayloadSizeBytes(invalidPayload)).toBe(0);
    });

    it('conta corretamente todos os documentos presentes no payload', () => {
      // 1 unit + 2 ingredients + 1 product + 1 customer + 1 order + 1 storeSettings = 7
      expect(countPayloadDocuments(MOCK_PAYLOAD)).toBe(7);
    });

    it('conta 0 quando não há registros e storeSettings é null', () => {
      const emptyPayload: BackupPayload = {
        format: 'esfiha-do-rubao-backup',
        version: 1,
        exportedAt: '2026-12-29T10:00:00.000Z',
        data: {
          measurementUnits: [],
          unitConversions: [],
          ingredients: [],
          packagingRules: [],
          products: [],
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
      expect(countPayloadDocuments(emptyPayload)).toBe(0);
    });
  });

  describe('formatMegabytes', () => {
    it('formata valores zerados ou negativos', () => {
      expect(formatMegabytes(0)).toEqual({ sizeMb: 0, formatted: '0,00 MB' });
      expect(formatMegabytes(-100)).toEqual({ sizeMb: 0, formatted: '0,00 MB' });
    });

    it('exibe "< 0,01 MB" para valores muito pequenos maiores que zero', () => {
      const res = formatMegabytes(500); // ~0.00047 MB
      expect(res.formatted).toBe('< 0,01 MB');
      expect(res.sizeMb).toBeGreaterThan(0);
    });

    it('formata valores normais em MB com 2 casas decimais em pt-BR', () => {
      const oneMb = 1024 * 1024;
      const res = formatMegabytes(oneMb * 2.5);
      expect(res.sizeMb).toBe(2.5);
      expect(res.formatted).toBe('2,50 MB');
    });
  });

  describe('formatQuotaPercentage', () => {
    it('formata 0% quando bytes for zero', () => {
      expect(formatQuotaPercentage(0, 1024)).toEqual({ percent: 0, formatted: '0,00%' });
    });

    it('exibe "< 0,01%" para valores percentuais muito pequenos', () => {
      const res = formatQuotaPercentage(1024, 1024); // 1KB de 1GB = ~0.000095%
      expect(res.formatted).toBe('< 0,01%');
      expect(res.percent).toBeGreaterThan(0);
    });

    it('calcula e formata percentual normal corretamente', () => {
      const quotaBytes = 100 * 1024 * 1024; // 100 MB
      const usedBytes = 10 * 1024 * 1024; // 10 MB = 10%
      const res = formatQuotaPercentage(usedBytes, 100);
      expect(res.percent).toBe(10);
      expect(res.formatted).toBe('10,00%');
    });
  });

  describe('buildDatabaseSizeInfo', () => {
    it('constrói objeto unificado com data ISO e timestamp', () => {
      const timestamp = 1700000000000;
      const info = buildDatabaseSizeInfo(1024 * 1024, 50, timestamp, 1024);

      expect(info.sizeBytes).toBe(1024 * 1024);
      expect(info.sizeMb).toBe(1);
      expect(info.sizeMbFormatted).toBe('1,00 MB');
      expect(info.totalDocuments).toBe(50);
      expect(info.calculatedAt).toBe(timestamp);
      expect(info.calculatedAtIso).toBe(new Date(timestamp).toISOString());
      expect(info.quotaMb).toBe(1024);
    });
  });

  describe('isDatabaseSizeCacheValid', () => {
    it('retorna false para cache nulo ou mal formatado', () => {
      expect(isDatabaseSizeCacheValid(null)).toBe(false);
      expect(isDatabaseSizeCacheValid({} as DatabaseSizeInfo)).toBe(false);
    });

    it('retorna true para medições dentro de 12 horas', () => {
      const fresh: DatabaseSizeInfo = {
        sizeBytes: 1000,
        sizeMb: 0.01,
        sizeMbFormatted: '0,01 MB',
        quotaMb: 1024,
        quotaPercent: 0.01,
        quotaPercentFormatted: '0,01%',
        totalDocuments: 10,
        calculatedAt: Date.now() - 3600 * 1000, // 1h atrás
        calculatedAtIso: new Date().toISOString(),
      };
      expect(isDatabaseSizeCacheValid(fresh)).toBe(true);
    });

    it('retorna false para medições mais antigas que 12 horas', () => {
      const expired: DatabaseSizeInfo = {
        sizeBytes: 1000,
        sizeMb: 0.01,
        sizeMbFormatted: '0,01 MB',
        quotaMb: 1024,
        quotaPercent: 0.01,
        quotaPercentFormatted: '0,01%',
        totalDocuments: 10,
        calculatedAt: Date.now() - (DATABASE_SIZE_CACHE_TTL_MS + 1000), // > 12h
        calculatedAtIso: new Date().toISOString(),
      };
      expect(isDatabaseSizeCacheValid(expired)).toBe(false);
    });
  });

  describe('persistência em localStorage', () => {
    it('salva e recupera DatabaseSizeInfo corretamente', () => {
      const info = buildDatabaseSizeInfo(2048, 12);
      saveStoredDatabaseSize(info);

      const loaded = getStoredDatabaseSize();
      expect(loaded).not.toBeNull();
      expect(loaded?.sizeBytes).toBe(2048);
      expect(loaded?.totalDocuments).toBe(12);
    });

    it('retorna null se não houver dados ou dados corrompidos', () => {
      expect(getStoredDatabaseSize()).toBeNull();

      localStorage.setItem(DATABASE_SIZE_CACHE_KEY, 'invalid-json');
      expect(getStoredDatabaseSize()).toBeNull();

      localStorage.setItem(DATABASE_SIZE_CACHE_KEY, JSON.stringify({ semBytes: true }));
      expect(getStoredDatabaseSize()).toBeNull();
    });

    it('remove cache com clearStoredDatabaseSize', () => {
      saveStoredDatabaseSize(buildDatabaseSizeInfo(100, 1));
      expect(getStoredDatabaseSize()).not.toBeNull();

      clearStoredDatabaseSize();
      expect(getStoredDatabaseSize()).toBeNull();
    });
  });
});
