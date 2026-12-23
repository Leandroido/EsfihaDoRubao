import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { UnitConversion, UnitConversionInput } from '@/src/types/catalog';
import { buildUnitConversionPayload, mapFirestoreDocToUnitConversion } from '@/src/utils/unitMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'unitConversions';

/** Assina em tempo real as regras de conversão de unidades cadastradas na loja. */
export function subscribeUnitConversions(
  onData: (conversions: UnitConversion[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const q = query(collection(db, COLLECTION_NAME), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) => mapFirestoreDocToUnitConversion(snap.id, snap.data(), timestampToIso));
      items.sort((a, b) => `${a.fromUnit}->${a.toUnit}`.localeCompare(`${b.fromUnit}->${b.toUnit}`, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
      catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
    },
  );
}

/** Cadastra uma nova regra de conversão de unidades no Firestore. */
export async function createUnitConversion(ownerId: string, input: UnitConversionInput): Promise<string> {
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      ...buildUnitConversionPayload(input),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

/** Atualiza uma regra de conversão existente. */
export async function updateUnitConversion(id: string, input: UnitConversionInput): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      ...buildUnitConversionPayload(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
}

/** Ativa ou desativa uma regra de conversão. */
export async function toggleUnitConversionActive(id: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), { active, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
}

/** Exclui uma regra de conversão do Firestore (restrito a admin pelas regras). */
export async function deleteUnitConversion(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
  }
}
