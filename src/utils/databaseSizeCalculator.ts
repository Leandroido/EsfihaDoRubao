import type { BackupPayload } from '@/src/types/backup';
import {
  DATABASE_SIZE_CACHE_KEY, DATABASE_SIZE_CACHE_TTL_MS,
  FIRESTORE_FREE_QUOTA_MB, type DatabaseSizeInfo,
} from '@/src/types/databaseSize';

/** Calcula o tamanho bruto em bytes dos dados serializados de um payload de backup. */
export function calculatePayloadSizeBytes(payload: BackupPayload): number {
  try {
    return new TextEncoder().encode(JSON.stringify(payload.data)).length;
  } catch { return 0; }
}

/** Soma a quantidade total de documentos presentes em todas as coleções do payload. */
export function countPayloadDocuments(payload: BackupPayload): number {
  const d = payload.data;
  const storeCount = d.storeSettings ? 1 : 0;
  const collections = [
    d.measurementUnits, d.unitConversions, d.ingredients, d.packagingRules, d.products,
    d.deliveryZones, d.customers, d.staffMembers, d.dailyStaff,
    d.purchaseNotes, d.ingredientPriceHistory, d.orders, d.invitedUsers,
  ];
  return collections.reduce((acc, list) => acc + (Array.isArray(list) ? list.length : 0), storeCount);
}

/** Converte bytes em Megabytes com formatação amigável em pt-BR. */
export function formatMegabytes(bytes: number): { sizeMb: number; formatted: string } {
  const safeBytes = Math.max(0, bytes);
  const sizeMb = safeBytes / (1024 * 1024);
  if (safeBytes > 0 && sizeMb < 0.01) return { sizeMb, formatted: '< 0,01 MB' };
  const formatted = `${sizeMb.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MB`;
  return { sizeMb: Number(sizeMb.toFixed(4)), formatted };
}

/** Calcula e formata a porcentagem de ocupação em relação à cota gratuita. */
export function formatQuotaPercentage(bytes: number, quotaMb = FIRESTORE_FREE_QUOTA_MB): { percent: number; formatted: string } {
  const safeBytes = Math.max(0, bytes);
  const quotaBytes = quotaMb * 1024 * 1024;
  const percent = quotaBytes > 0 ? (safeBytes / quotaBytes) * 100 : 0;
  if (percent > 0 && percent < 0.01) return { percent, formatted: '< 0,01%' };
  const formatted = `${percent.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  return { percent: Number(percent.toFixed(4)), formatted };
}

/** Monta a estrutura unificada DatabaseSizeInfo a partir de bytes e documentos. */
export function buildDatabaseSizeInfo(
  sizeBytes: number, totalDocuments: number, timestamp = Date.now(), quotaMb = FIRESTORE_FREE_QUOTA_MB,
): DatabaseSizeInfo {
  const { sizeMb, formatted: sizeMbFormatted } = formatMegabytes(sizeBytes);
  const { percent: quotaPercent, formatted: quotaPercentFormatted } = formatQuotaPercentage(sizeBytes, quotaMb);
  return {
    sizeBytes, sizeMb, sizeMbFormatted, quotaMb,
    quotaPercent, quotaPercentFormatted, totalDocuments,
    calculatedAt: timestamp, calculatedAtIso: new Date(timestamp).toISOString(),
  };
}

/** Verifica se a medição em cache ainda está dentro do período de validade (12h). */
export function isDatabaseSizeCacheValid(cache: DatabaseSizeInfo | null, maxAgeMs = DATABASE_SIZE_CACHE_TTL_MS): boolean {
  if (!cache || typeof cache.calculatedAt !== 'number' || typeof cache.sizeBytes !== 'number') return false;
  return Date.now() - cache.calculatedAt < maxAgeMs;
}

/** Recupera a medição salva em localStorage com proteção contra falhas. */
export function getStoredDatabaseSize(): DatabaseSizeInfo | null {
  try {
    const raw = localStorage.getItem(DATABASE_SIZE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DatabaseSizeInfo;
    return typeof parsed?.sizeBytes === 'number' && typeof parsed?.calculatedAt === 'number' ? parsed : null;
  } catch { return null; }
}

/** Salva a medição em localStorage com proteção contra quota de storage. */
export function saveStoredDatabaseSize(info: DatabaseSizeInfo): void {
  try { localStorage.setItem(DATABASE_SIZE_CACHE_KEY, JSON.stringify(info)); } catch { /* noop */ }
}

/** Remove o cache salvo em localStorage. */
export function clearStoredDatabaseSize(): void {
  try { localStorage.removeItem(DATABASE_SIZE_CACHE_KEY); } catch { /* noop */ }
}
