import type { BackupCounts, BackupPayload, BackupRecord } from '@/src/types/backup';

const BACKUP_FORMAT = 'esfiha-do-rubao-backup';

function normalizeRecords(value: unknown): BackupRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is BackupRecord => Boolean(item && typeof item === 'object' && typeof (item as BackupRecord).id === 'string' && (item as BackupRecord).id.trim().length > 0));
}

/** Converte Timestamp/Date/string de documento Firestore para valor serializável em JSON. */
export function serializeFirestoreValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (Array.isArray(value)) return value.map(serializeFirestoreValue);
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, serializeFirestoreValue(v)]));
  }
  return value;
}

/** Faz o parse e validação estrutural de um arquivo JSON de backup. */
export function parseBackupJson(rawText: string): { payload: BackupPayload | null; error: string | null } {
  try {
    const parsed = JSON.parse(rawText.replace(/^\uFEFF/, '').trim()) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object' || parsed.format !== BACKUP_FORMAT || parsed.version !== 1 || !parsed.data || typeof parsed.data !== 'object') {
      return { payload: null, error: 'Arquivo JSON inválido ou não pertence ao backup Esfiha do Rubão.' };
    }
    const d = parsed.data;
    const storeSettings = d.storeSettings && typeof d.storeSettings === 'object' && !Array.isArray(d.storeSettings)
      ? (d.storeSettings as Record<string, unknown>)
      : null;
    return {
      error: null,
      payload: {
        format: BACKUP_FORMAT,
        version: 1,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        data: {
          measurementUnits: normalizeRecords(d.measurementUnits),
          unitConversions: normalizeRecords(d.unitConversions),
          ingredients: normalizeRecords(d.ingredients),
          products: normalizeRecords(d.products),
          deliveryZones: normalizeRecords(d.deliveryZones),
          customers: normalizeRecords(d.customers),
          expenseTypes: normalizeRecords(d.expenseTypes),
          dailyExpenses: normalizeRecords(d.dailyExpenses),
          purchaseNotes: normalizeRecords(d.purchaseNotes),
          ingredientPriceHistory: normalizeRecords(d.ingredientPriceHistory),
          orders: normalizeRecords(d.orders),
          storeSettings,
          invitedUsers: normalizeRecords(d.invitedUsers),
        },
      },
    };
  } catch {
    return { payload: null, error: 'Não foi possível ler o arquivo JSON. Verifique se o conteúdo está bem formatado.' };
  }
}

/** Calcula a quantidade de registros em cada coleção do backup. */
export function getBackupCounts(payload: BackupPayload): BackupCounts {
  return {
    measurementUnits: payload.data.measurementUnits.length,
    unitConversions: payload.data.unitConversions.length,
    ingredients: payload.data.ingredients.length,
    products: payload.data.products.length,
    deliveryZones: payload.data.deliveryZones.length,
    customers: payload.data.customers.length,
    expenseTypes: payload.data.expenseTypes.length,
    dailyExpenses: payload.data.dailyExpenses.length,
    purchaseNotes: payload.data.purchaseNotes.length,
    ingredientPriceHistory: payload.data.ingredientPriceHistory.length,
    orders: payload.data.orders.length,
    storeSettings: payload.data.storeSettings ? 1 : 0,
    invitedUsers: payload.data.invitedUsers.length,
  };
}

/** Dispara download local de um objeto BackupPayload como arquivo .json. */
export function triggerJsonDownload(payload: BackupPayload, dateIso: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: `esfiha-do-rubao-backup-${dateIso}.json` });
  document.body.appendChild(link); link.click(); document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Lê o conteúdo texto de um arquivo selecionado com fallback via FileReader para compatibilidade mobile. */
export async function readBackupFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') { try { return await file.text(); } catch { /* fallback abaixo */ } }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler arquivo'));
    reader.readAsText(file, 'utf-8');
  });
}
