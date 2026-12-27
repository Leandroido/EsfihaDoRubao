import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, type Unsubscribe } from 'firebase/firestore';
import type { ExpenseType, ExpenseTypeInput } from '@/src/types/expense';
import { buildExpenseTypePayload, mapFirestoreDocToExpenseType } from '@/src/utils/expenseMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'expenseTypes';

/** Assina em tempo real os tipos/beneficiários de gastos cadastrados (acesso exclusivo admin). */
export function subscribeExpenseTypes(onData: (items: ExpenseType[]) => void, onError: (error: Error) => void): Unsubscribe {
  const q = query(collection(db, COLLECTION_NAME), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) => mapFirestoreDocToExpenseType(snap.id, snap.data(), timestampToIso));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
      catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
    },
  );
}

/** Cadastra um novo tipo/beneficiário de gasto diário. */
export async function createExpenseType(ownerId: string, input: ExpenseTypeInput): Promise<string> {
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      ...buildExpenseTypePayload(input),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) { handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME); }
}

/** Atualiza dados de um tipo de gasto existente. */
export async function updateExpenseType(id: string, input: ExpenseTypeInput): Promise<void> {
  try { await updateDoc(doc(db, COLLECTION_NAME, id), { ...buildExpenseTypePayload(input), updatedAt: serverTimestamp() }); }
  catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}

/** Ativa ou desativa um tipo de gasto cadastrado. */
export async function toggleExpenseTypeActive(id: string, active: boolean): Promise<void> {
  try { await updateDoc(doc(db, COLLECTION_NAME, id), { active: Boolean(active), updatedAt: serverTimestamp() }); }
  catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}

/** Remove permanentemente um tipo de gasto (exclusivo admin). */
export async function deleteExpenseType(id: string): Promise<void> {
  try { await deleteDoc(doc(db, COLLECTION_NAME, id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`); }
}
