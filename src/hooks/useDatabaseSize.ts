import { useCallback, useEffect, useState } from 'react';
import type { BackupPayload } from '@/src/types/backup';
import type { DatabaseSizeInfo } from '@/src/types/databaseSize';
import {
  getStoredDatabaseSize,
  isDatabaseSizeCacheValid,
} from '@/src/utils/databaseSizeCalculator';
import {
  fetchDatabaseSize,
  updateDatabaseSizeCacheFromPayload,
} from '@/src/services/databaseSizeService';

interface UseDatabaseSizeResult {
  data: DatabaseSizeInfo | null;
  loading: boolean;
  error: string | null;
  recalculate: () => Promise<void>;
  syncFromPayload: (payload: BackupPayload) => void;
  isCached: boolean;
}

/**
 * Hook de gerenciamento do mostrador de tamanho do banco em MB com cache de 12 horas.
 * Evita leituras desnecessárias de quota no Firestore priorizando dados locais válidos.
 */
export function useDatabaseSize(autoFetch = true): UseDatabaseSizeResult {
  const [data, setData] = useState<DatabaseSizeInfo | null>(() => {
    const cached = getStoredDatabaseSize();
    return isDatabaseSizeCacheValid(cached) ? cached : null;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDatabaseSize(force);
      setData(res);
    } catch {
      setError('Não foi possível calcular o tamanho do banco no momento.');
    } finally {
      setLoading(false);
    }
  }, []);

  const recalculate = useCallback(async () => {
    await loadData(true);
  }, [loadData]);

  const syncFromPayload = useCallback((payload: BackupPayload) => {
    try {
      const updated = updateDatabaseSizeCacheFromPayload(payload);
      setData(updated);
      setError(null);
    } catch {
      // Ignora erro de sincronização secundária
    }
  }, []);

  useEffect(() => {
    const cached = getStoredDatabaseSize();
    if (isDatabaseSizeCacheValid(cached)) {
      setData(cached);
      return;
    }
    if (autoFetch) {
      void loadData(false);
    }
  }, [autoFetch, loadData]);

  return {
    data,
    loading,
    error,
    recalculate,
    syncFromPayload,
    isCached: Boolean(data && isDatabaseSizeCacheValid(data)),
  };
}
