/**
 * Tipos e contratos para a estimativa e exibição do tamanho do banco de dados (em MB)
 * e controle de cota na área de backup.
 */

/** Chave padrão de armazenamento local para o cache de tamanho do banco. */
export const DATABASE_SIZE_CACHE_KEY = 'rubao_db_size_cache_v1';

/** Tempo de vida do cache em milissegundos (12 horas). */
export const DATABASE_SIZE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

/** Limite padrão de armazenamento da cota gratuita Spark do Firestore (1 GiB = 1.024 MB). */
export const FIRESTORE_FREE_QUOTA_MB = 1024;

/** Estrutura dos dados de medição de tamanho e uso da cota do banco. */
export interface DatabaseSizeInfo {
  /** Tamanho total dos documentos em bytes. */
  sizeBytes: number;
  /** Tamanho convertido em megabytes numérico. */
  sizeMb: number;
  /** Tamanho formatado amigável para exibição (ex.: "0,45 MB" ou "< 0,01 MB"). */
  sizeMbFormatted: string;
  /** Limite de cota de referência em megabytes (padrão 1.024 MB). */
  quotaMb: number;
  /** Percentual numérico de uso em relação à cota (0 a 100). */
  quotaPercent: number;
  /** Percentual formatado para exibição (ex.: "0,04%"). */
  quotaPercentFormatted: string;
  /** Total de documentos/registros contabilizados no banco. */
  totalDocuments: number;
  /** Timestamp Unix (ms) em que a medição foi calculada. */
  calculatedAt: number;
  /** Data e hora em formato ISO da medição. */
  calculatedAtIso: string;
}
