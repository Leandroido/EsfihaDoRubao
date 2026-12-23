import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { ALL_BACKUP_KEYS, type BackupCollectionKey, type BackupImportResult, type BackupPayload, type BackupRecord } from '@/src/types/backup';
import { sanitizeOrderRecord, validId } from '@/src/utils/backupOrderSanitizer';
import { sanitizeIngredientRecord, sanitizeProductRecord, sanitizeSimpleRecord } from '@/src/utils/backupSanitizers';
import { serializeFirestoreValue } from '@/src/utils/backupSerializer';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const EXPORT_LIMIT = 500;
const BATCH_CHUNK = 400;
const ARRAY_COLLECTIONS = ALL_BACKUP_KEYS.filter((k): k is Exclude<BackupCollectionKey, 'storeSettings'> => k !== 'storeSettings');
const IMMUTABLE_CREATE_ONLY = new Set<string>(['purchaseNotes', 'ingredientPriceHistory', 'invitedUsers', 'orders']);
const CREATE_ONLY_TS = new Set<string>(['purchaseNotes', 'ingredientPriceHistory']);
type BatchOp = (batch: ReturnType<typeof writeBatch>) => void;

async function fetchCollection(name: string): Promise<BackupRecord[]> {
  const snap = await getDocs(query(collection(db, name), limit(EXPORT_LIMIT)));
  return snap.docs.map((d) => ({ id: d.id, ...(serializeFirestoreValue(d.data()) as Record<string, unknown>) }));
}

async function commitOps(ops: BatchOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_CHUNK) {
    const batch = writeBatch(db); ops.slice(i, i + BATCH_CHUNK).forEach((fn) => fn(batch)); await batch.commit();
  }
}

function sanitizeForCollection(col: BackupCollectionKey, record: Record<string, unknown>, uid: string): Record<string, unknown> | null {
  if (col === 'ingredients') return sanitizeIngredientRecord(record, uid);
  if (col === 'products') return sanitizeProductRecord(record, uid);
  return sanitizeSimpleRecord(col, record, uid);
}

/** Exporta todas as coleções compartilhadas e configurações da loja para um BackupPayload JSON. */
export async function exportStoreBackup(): Promise<BackupPayload> {
  try {
    const [results, storeSnap] = await Promise.all([Promise.all(ARRAY_COLLECTIONS.map(fetchCollection)), getDoc(doc(db, 'settings', 'store'))]);
    const byKey = Object.fromEntries(ARRAY_COLLECTIONS.map((col, idx) => [col, results[idx]])) as Record<Exclude<BackupCollectionKey, 'storeSettings'>, BackupRecord[]>;
    return {
      format: 'esfiha-do-rubao-backup', version: 1, exportedAt: new Date().toISOString(),
      data: { ...byKey, storeSettings: storeSnap.exists() ? (serializeFirestoreValue(storeSnap.data()) as Record<string, unknown>) : null },
    };
  } catch (error) {
    return handleFirestoreError(error, OperationType.LIST, 'backup-export');
  }
}

/** Importa as coleções selecionadas de um backup JSON respeitando as regras do Firestore. */
export async function importStoreBackup(uid: string, payload: BackupPayload, selected: BackupCollectionKey[]): Promise<BackupImportResult> {
  const result: BackupImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
  const statusUpdates: BatchOp[] = [];
  try {
    for (const col of selected) {
      if (col === 'storeSettings') {
        if (!payload.data.storeSettings) continue;
        const clean = sanitizeSimpleRecord('storeSettings', payload.data.storeSettings, uid);
        if (!clean) { result.skipped += 1; continue; }
        const ref = doc(db, 'settings', 'store');
        const exists = (await getDoc(ref)).exists();
        if (exists) await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
        else await setDoc(ref, { ...clean, updatedAt: serverTimestamp() });
        result[exists ? 'updated' : 'created'] += 1;
        continue;
      }
      const existingIds = new Set((await fetchCollection(col)).map((d) => d.id));
      const ops: BatchOp[] = [];
      for (const record of payload.data[col]) {
        if (col === 'orders') {
          const docId = record.id.trim();
          const parsedOrder = !validId(docId) || existingIds.has(docId) ? null : sanitizeOrderRecord(record, uid);
          if (!parsedOrder) { result.skipped += 1; continue; }
          const ref = doc(db, 'orders', docId);
          ops.push((b) => b.set(ref, { ...parsedOrder.payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
          if (parsedOrder.targetStatus !== 'em_preparo') statusUpdates.push((b) => b.update(ref, { status: parsedOrder.targetStatus, updatedAt: serverTimestamp() }));
          result.created += 1; continue;
        }
        const clean = sanitizeForCollection(col, record, uid);
        const docId = clean && col === 'invitedUsers' ? String(clean.email) : record.id.trim();
        if (!clean || (col !== 'invitedUsers' && !validId(docId))) { result.skipped += 1; continue; }
        const ref = doc(db, col, docId);
        if (existingIds.has(docId)) {
          if (IMMUTABLE_CREATE_ONLY.has(col)) { result.skipped += 1; continue; }
          const mutable = { ...clean };
          delete mutable.ownerId;
          ops.push((b) => b.update(ref, { ...mutable, updatedAt: serverTimestamp() }));
          result.updated += 1;
        } else {
          const ts = CREATE_ONLY_TS.has(col) ? { createdAt: serverTimestamp() } : { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
          ops.push((b) => b.set(ref, { ...clean, ...ts }));
          result.created += 1;
        }
      }
      await commitOps(ops);
    }
    if (statusUpdates.length > 0) await commitOps(statusUpdates);
    return result;
  } catch (error) {
    return handleFirestoreError(error, OperationType.WRITE, 'backup-import');
  }
}
