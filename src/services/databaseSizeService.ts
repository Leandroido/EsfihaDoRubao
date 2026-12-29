import type { BackupPayload } from '@/src/types/backup';
import type { DatabaseSizeInfo } from '@/src/types/databaseSize';
import {
  buildDatabaseSizeInfo,
  calculatePayloadSizeBytes,
  countPayloadDocuments,
  getStoredDatabaseSize,
  isDatabaseSizeCacheValid,
  saveStoredDatabaseSize,
} from '@/src/utils/databaseSizeCalculator';
import { exportStoreBackup } from './backupService';

/** Atualiza e persiste em cache as métricas de tamanho a partir de um payload de backup já carregado. */
export function updateDatabaseSizeCacheFromPayload(payload: BackupPayload): DatabaseSizeInfo {
  const bytes = calculatePayloadSizeBytes(payload);
  const docs = countPayloadDocuments(payload);
  const info = buildDatabaseSizeInfo(bytes, docs);
  saveStoredDatabaseSize(info);
  return info;
}

/**
 * Retorna a medição de tamanho do banco em MB.
 * Se forceRefresh for falso e houver cache válido (< 12h), retorna o valor em cache sem ler o Firestore.
 * Caso contrário, exporta as coleções, calcula o tamanho, atualiza o cache local e retorna as métricas.
 */
export async function fetchDatabaseSize(forceRefresh = false): Promise<DatabaseSizeInfo> {
  if (!forceRefresh) {
    const cached = getStoredDatabaseSize();
    if (isDatabaseSizeCacheValid(cached)) {
      return cached!;
    }
  }

  const payload = await exportStoreBackup();
  return updateDatabaseSizeCacheFromPayload(payload);
}
