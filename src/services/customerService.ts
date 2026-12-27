import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { CustomerFormInput, CustomerLookupResult, CustomerRecord } from '@/src/types/customer';
import type { OrderInput } from '@/src/types/order';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';
import { buildCustomerOrderUpdate, mapDocToCustomerRecord, sanitizeCustomerAddress, toCustomerLookupResult } from '@/src/utils/customerMapper';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { findLatestOrderByPhone } from './orderService';

const COLLECTION_NAME = 'customers';
const MAX_CUSTOMERS_LIST = 500;

/** Busca estritamente em `customers` pelo telefone normalizado (sem fallback em pedidos). */
export async function getCustomerRecordByPhone(rawPhone: string): Promise<CustomerRecord | null> {
  const phoneKey = normalizePhoneDigits(rawPhone);
  if (phoneKey.length < 8 || phoneKey.length > 15) return null;
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAME, phoneKey));
    return snap.exists() ? mapDocToCustomerRecord(phoneKey, snap.data() as Record<string, unknown>, timestampToIso) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${COLLECTION_NAME}/${phoneKey}`);
  }
}

/** Lista clientes cadastrados na coleção `customers`, ordenados por nome. */
export async function listCustomers(): Promise<CustomerRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, COLLECTION_NAME), limit(MAX_CUSTOMERS_LIST)));
    return snap.docs
      .map((d) => mapDocToCustomerRecord(d.id, d.data() as Record<string, unknown>, timestampToIso))
      .sort((a, b) => (a.name || a.phone).localeCompare(b.name || b.phone, 'pt-BR'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

/** Cria ou edita cliente em Cadastros (único local que altera um nome já cadastrado). */
export async function saveCustomerRecord(ownerId: string, input: CustomerFormInput, editingPhoneKey?: string): Promise<CustomerRecord> {
  const phoneKey = editingPhoneKey ?? normalizePhoneDigits(input.phone);
  if (phoneKey.length < 8 || phoneKey.length > 15) throw new Error('Informe um telefone válido com 8 a 15 dígitos.');
  const payload = {
    phone: sanitizeText(input.phone, VALIDATION_LIMITS.customerPhoneMax),
    name: sanitizeText(input.name, VALIDATION_LIMITS.customerNameMax),
    address: sanitizeCustomerAddress(input.address),
    deliveryFeeCents: Math.min(VALIDATION_LIMITS.maxPriceCents, Math.max(0, Math.trunc(input.deliveryFeeCents || 0))),
    deliveryNotes: sanitizeText(input.deliveryNotes, VALIDATION_LIMITS.notesMax),
  };
  const ref = doc(db, COLLECTION_NAME, phoneKey);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && !editingPhoneKey) throw new Error('Já existe um cliente cadastrado com este número de telefone.');
    await (snap.exists()
      ? updateDoc(ref, { ...payload, updatedAt: serverTimestamp() })
      : setDoc(ref, { phoneKey, ...payload, ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    const updated = await getDoc(ref);
    return mapDocToCustomerRecord(phoneKey, (updated.data() ?? {}) as Record<string, unknown>, timestampToIso);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Já existe um cliente')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTION_NAME}/${phoneKey}`);
  }
}

/** Exclui um cliente cadastrado (restrito a administradores nas regras do Firestore). */
export async function deleteCustomerRecord(phoneKey: string): Promise<void> {
  try { await deleteDoc(doc(db, COLLECTION_NAME, phoneKey)); } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${phoneKey}`);
  }
}

/** Busca cliente pelo telefone em `customers` ou, se ausente, no último pedido recente. */
export async function lookupCustomerByPhone(rawPhone: string): Promise<CustomerLookupResult | null> {
  const phoneKey = normalizePhoneDigits(rawPhone);
  if (phoneKey.length < 8) return null;
  if (phoneKey.length <= 15) {
    try { const record = await getCustomerRecordByPhone(rawPhone); if (record) return toCustomerLookupResult(record); } catch { /* Fallback. */ }
  }
  const order = await findLatestOrderByPhone(rawPhone);
  return order ? toCustomerLookupResult(order) : null;
}

/** Cria ou atualiza cliente ao salvar um pedido, mantendo sempre o nome já cadastrado. */
export async function upsertCustomerFromOrder(ownerId: string, input: OrderInput, deliveryNotes?: string): Promise<void> {
  const phoneKey = normalizePhoneDigits(input.customerPhone);
  if (!ownerId || phoneKey.length < 8 || phoneKey.length > 15) return;
  const ref = doc(db, COLLECTION_NAME, phoneKey);
  try {
    const snap = await getDoc(ref);
    const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
    const fields = buildCustomerOrderUpdate(data, input, deliveryNotes);
    await (snap.exists()
      ? updateDoc(ref, { ...fields, updatedAt: serverTimestamp() })
      : setDoc(ref, { phoneKey, ...fields, ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  } catch (error) {
    try { handleFirestoreError(error, OperationType.WRITE, `${COLLECTION_NAME}/${phoneKey}`); } catch { /* Não bloqueia o pedido. */ }
  }
}
