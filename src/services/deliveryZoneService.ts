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
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'deliveryZones';

/** Assina em tempo real as taxas de entrega compartilhadas da loja. */
export function subscribeDeliveryZones(
  _ownerId: string,
  onData: (zones: DeliveryZone[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const q = query(collection(db, COLLECTION_NAME), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DeliveryZone[] = snapshot.docs.map((snap) => {
        const data = snap.data();
        return {
          id: snap.id,
          neighborhood: String(data.neighborhood ?? ''),
          feeCents: Number(data.feeCents ?? 0),
          active: Boolean(data.active),
          ownerId: String(data.ownerId ?? ''),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      items.sort((a, b) => a.neighborhood.localeCompare(b.neighborhood, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/** Cadastra uma nova taxa de entrega por bairro/região. */
export async function createDeliveryZone(ownerId: string, input: DeliveryZoneInput): Promise<string> {
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      neighborhood: sanitizeText(input.neighborhood, VALIDATION_LIMITS.neighborhoodMax),
      feeCents: Math.trunc(input.feeCents),
      active: input.active,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

/** Atualiza dados de uma taxa de entrega existente. */
export async function updateDeliveryZone(id: string, input: DeliveryZoneInput): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      neighborhood: sanitizeText(input.neighborhood, VALIDATION_LIMITS.neighborhoodMax),
      feeCents: Math.trunc(input.feeCents),
      active: input.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
}

/** Ativa ou desativa uma taxa de entrega. */
export async function toggleDeliveryZoneActive(id: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
}

/** Exclui permanentemente uma taxa de entrega (permitido apenas para administradores). */
export async function deleteDeliveryZone(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
  }
}
