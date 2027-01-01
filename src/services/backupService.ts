import { collection, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { ALL_BACKUP_KEYS, type BackupCollectionKey, type BackupImportResult, type BackupPayload, type BackupRecord } from '@/src/types/backup';
import { sanitizeCustomerRecord, sanitizeDailyStaffRecord, sanitizePackagingRuleRecord, sanitizeStaffMemberRecord } from '@/src/utils/backupExtraSanitizers';
import { sanitizeOrderRecord, validId } from '@/src/utils/backupOrderSanitizer';
import { sanitizeIngredientRecord, sanitizeProductRecord, sanitizeSimpleRecord } from '@/src/utils/backupSanitizers';
import { serializeFirestoreValue } from '@/src/utils/backupSerializer';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { fetchAllCollectionDocs } from './firestorePagination';

const BATCH_CHUNK = 400;
const ARRAY_COLLECTIONS = ALL_BACKUP_KEYS.filter((k): k is Exclude<BackupCollectionKey, 'storeSettings'> => k !== 'storeSettings');
const IMMUTABLE_CREATE_ONLY = new Set<string>(['purchaseNotes', 'ingredientPriceHistory', 'invitedUsers', 'orders']);
const CREATE_ONLY_TS = new Set<string>(['purchaseNotes', 'ingredientPriceHistory']);
type BatchOp = (batch: ReturnType<typeof writeBatch>) => void;
const fetchCollection = (name: string): Promise<BackupRecord[]> => fetchAllCollectionDocs(name, (d) => ({ id: d.id, ...(serializeFirestoreValue(d.data()) as Record<string, unknown>) }));

async function commitOps(ops: BatchOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_CHUNK) { const batch = writeBatch(db); ops.slice(i, i + BATCH_CHUNK).forEach((fn) => fn(batch)); await batch.commit(); }
}

function sanitizeForCollection(col: BackupCollectionKey, record: Record<string, unknown>, uid: string): Record<string, unknown> | null {
  if (col === 'ingredients') return sanitizeIngredientRecord(record, uid);
  if (col === 'packagingRules') return sanitizePackagingRuleRecord(record, uid);
  if (col === 'products') return sanitizeProductRecord(record, uid);
  if (col === 'customers') return sanitizeCustomerRecord(record, uid);
  if (col === 'staffMembers') return sanitizeStaffMemberRecord(record, uid);
  return col === 'dailyStaff' ? sanitizeDailyStaffRecord(record, uid) : sanitizeSimpleRecord(col, record, uid);
}

/** Exporta todas as coleções compartilhadas (paginadas em lotes) e configurações da loja para JSON. */
export async function exportStoreBackup(): Promise<BackupPayload> {
  try {
    const [results, storeSnap] = await Promise.all([Promise.all(ARRAY_COLLECTIONS.map(fetchCollection)), getDoc(doc(db, 'settings', 'store'))]);
    const byKey = Object.fromEntries(ARRAY_COLLECTIONS.map((col, idx) => [col, results[idx]])) as Record<Exclude<BackupCollectionKey, 'storeSettings'>, BackupRecord[]>;
    return {
      format: 'esfiha-do-rubao-backup', version: 1, exportedAt: new Date().toISOString(),
      data: { ...byKey, storeSettings: storeSnap.exists() ? (serializeFirestoreValue(storeSnap.data()) as Record<string, unknown>) : null },
    };
  } catch (error) { return handleFirestoreError(error, OperationType.LIST, 'backup-export'); }
}

/** Importa as coleções selecionadas em ordem canônica, sem teto de documentos e protegendo referências órfãs. */
export async function importStoreBackup(uid: string, payload: BackupPayload, selected: BackupCollectionKey[]): Promise<BackupImportResult> {
  const result: BackupImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
  const statusUpdates: BatchOp[] = []; const finalStatusUpdates: BatchOp[] = [];
  const ordered = ALL_BACKUP_KEYS.filter((k) => selected.includes(k));
  try {
    for (const col of ordered) {
      if (col === 'storeSettings') {
        if (!payload.data.storeSettings) continue;
        const clean = sanitizeSimpleRecord('storeSettings', payload.data.storeSettings, uid);
        if (!clean) { result.skipped += 1; continue; }
        const ref = doc(db, 'settings', 'store'); const exists = (await getDoc(ref)).exists();
        await (exists ? updateDoc(ref, { ...clean, updatedAt: serverTimestamp() }) : setDoc(ref, { ...clean, updatedAt: serverTimestamp() }));
        result[exists ? 'updated' : 'created'] += 1; continue;
      }
      const [existingIds, validStaffMemberIds] = await Promise.all([
        fetchCollection(col).then((docs) => new Set(docs.map((d) => d.id))),
        col === 'dailyStaff' ? fetchAllCollectionDocs('staffMembers', (d) => d.id).then((ids) => new Set(ids)) : Promise.resolve(null),
      ]);
      const ops: BatchOp[] = [];
      for (const record of payload.data[col]) {
        if (col === 'orders') {
          const docId = record.id.trim();
          const parsedOrder = !validId(docId) || existingIds.has(docId) ? null : sanitizeOrderRecord(record, uid);
          if (!parsedOrder) { result.skipped += 1; continue; }
          const ref = doc(db, 'orders', docId);
          ops.push((b) => b.set(ref, { ...parsedOrder.payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
          const moto = parsedOrder.motoboy ?? {}; const doneAt = parsedOrder.completedAtIso ? { completedAt: Timestamp.fromDate(new Date(parsedOrder.completedAtIso)) } : {};
          if (parsedOrder.payload.fulfillmentType === 'delivery' && parsedOrder.targetStatus === 'concluido') {
            statusUpdates.push((b) => b.update(ref, { status: 'saiu_para_entrega', ...moto, updatedAt: serverTimestamp() }));
            finalStatusUpdates.push((b) => b.update(ref, { status: 'concluido', ...doneAt, updatedAt: serverTimestamp() }));
          } else if (parsedOrder.targetStatus !== 'em_preparo') {
            statusUpdates.push((b) => b.update(ref, { status: parsedOrder.targetStatus, ...(parsedOrder.targetStatus === 'saiu_para_entrega' ? moto : parsedOrder.targetStatus === 'concluido' ? doneAt : {}), updatedAt: serverTimestamp() }));
          } else if (parsedOrder.motoboy) statusUpdates.push((b) => b.update(ref, { ...moto, updatedAt: serverTimestamp() }));
          result.created += 1; continue;
        }
        const clean = sanitizeForCollection(col, record, uid);
        const docId = !clean ? '' : col === 'invitedUsers' ? String(clean.email) : col === 'customers' ? String(clean.phoneKey) : col === 'dailyStaff' ? `${String(clean.operationDate)}_${String(clean.staffMemberId)}` : record.id.trim();
        const missingStaffRef = col === 'dailyStaff' && clean && validStaffMemberIds && !validStaffMemberIds.has(String(clean.staffMemberId));
        if (!clean || missingStaffRef || (col !== 'invitedUsers' && !validId(docId))) { result.skipped += 1; continue; }
        const ref = doc(db, col, docId);
        if (existingIds.has(docId)) {
          if (IMMUTABLE_CREATE_ONLY.has(col)) { result.skipped += 1; continue; }
          const mutable = { ...clean }; delete mutable.ownerId;
          if (col === 'customers') delete mutable.phoneKey;
          if (col === 'dailyStaff') { delete mutable.operationDate; delete mutable.staffMemberId; }
          ops.push((b) => b.update(ref, { ...mutable, updatedAt: serverTimestamp() })); result.updated += 1;
        } else {
          const ts = CREATE_ONLY_TS.has(col) ? { createdAt: serverTimestamp() } : { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
          ops.push((b) => b.set(ref, { ...clean, ...ts })); result.created += 1;
        }
      }
      await commitOps(ops);
    }
    if (statusUpdates.length > 0) await commitOps(statusUpdates); if (finalStatusUpdates.length > 0) await commitOps(finalStatusUpdates);
    return result;
  } catch (error) { return handleFirestoreError(error, OperationType.WRITE, 'backup-import'); }
}
