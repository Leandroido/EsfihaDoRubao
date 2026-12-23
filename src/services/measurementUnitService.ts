import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, writeBatch, type Unsubscribe } from 'firebase/firestore';
import type { MeasurementUnit, MeasurementUnitInput } from '@/src/types/catalog';
import { DEFAULT_MEASUREMENT_UNITS, DEFAULT_UNIT_CONVERSIONS } from '@/src/utils/unitConversion';
import { buildMeasurementUnitPayload, mapFirestoreDocToMeasurementUnit } from '@/src/utils/unitMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const UNITS_COLLECTION = 'measurementUnits';
const CONVERSIONS_COLLECTION = 'unitConversions';

/** Assina em tempo real as unidades de medida cadastradas na loja. */
export function subscribeMeasurementUnits(
  onData: (units: MeasurementUnit[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const q = query(collection(db, UNITS_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) => mapFirestoreDocToMeasurementUnit(snap.id, snap.data(), timestampToIso));
      items.sort((a, b) => a.code.localeCompare(b.code, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, UNITS_COLLECTION); }
      catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
    },
  );
}

/** Cadastra uma nova unidade de medida no Firestore. */
export async function createMeasurementUnit(ownerId: string, input: MeasurementUnitInput): Promise<string> {
  try {
    const payload = buildMeasurementUnitPayload(input);
    const ref = await addDoc(collection(db, UNITS_COLLECTION), {
      ...payload,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, UNITS_COLLECTION);
  }
}

/** Atualiza dados de uma unidade de medida existente. */
export async function updateMeasurementUnit(id: string, input: MeasurementUnitInput): Promise<void> {
  try {
    await updateDoc(doc(db, UNITS_COLLECTION, id), {
      ...buildMeasurementUnitPayload(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UNITS_COLLECTION}/${id}`);
  }
}

/** Ativa ou desativa uma unidade de medida. */
export async function toggleMeasurementUnitActive(id: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, UNITS_COLLECTION, id), { active, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${UNITS_COLLECTION}/${id}`);
  }
}

/** Exclui uma unidade de medida do Firestore (restrito a admin pelas regras). */
export async function deleteMeasurementUnit(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, UNITS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${UNITS_COLLECTION}/${id}`);
  }
}

/** Carrega em lote as unidades (un, g, kg, ml, l) e conversões padrão (1kg=1000g, 1l=1000ml). */
export async function seedDefaultUnitsAndConversions(ownerId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const unit of DEFAULT_MEASUREMENT_UNITS) {
      batch.set(doc(collection(db, UNITS_COLLECTION)), {
        ...unit, ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
    }
    for (const conv of DEFAULT_UNIT_CONVERSIONS) {
      batch.set(doc(collection(db, CONVERSIONS_COLLECTION)), {
        ...conv, ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, UNITS_COLLECTION);
  }
}
