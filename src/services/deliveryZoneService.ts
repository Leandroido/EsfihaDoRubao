import { addDoc, collection, deleteDoc, doc, documentId, orderBy, query, serverTimestamp, updateDoc, type Unsubscribe } from 'firebase/firestore';
import type { DeliveryRegion, DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { subscribeChunkedQuery } from './firestoreLivePagination';

const COLLECTION_NAME = 'deliveryZones';
const VALID_REGIONS = new Set<DeliveryRegion>(['centro', 'norte', 'sul', 'oeste']);

const optRegion = (v: unknown): DeliveryRegion | undefined =>
  typeof v === 'string' && VALID_REGIONS.has(v as DeliveryRegion) ? (v as DeliveryRegion) : undefined;

const optMinutes = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 240 ? v : undefined;

/** Assina em tempo real as taxas de entrega compartilhadas da loja com carregamento por partes. */
export function subscribeDeliveryZones(
  _ownerId: string,
  onData: (zones: DeliveryZone[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const baseQuery = query(collection(db, COLLECTION_NAME), orderBy(documentId()));
  return subscribeChunkedQuery(
    COLLECTION_NAME,
    baseQuery,
    (snap) => {
      const data = snap.data();
      const estimatedDeliveryMinutes = optMinutes(data.estimatedDeliveryMinutes);
      const region = optRegion(data.region);
      return {
        id: snap.id, neighborhood: String(data.neighborhood ?? ''), feeCents: Number(data.feeCents ?? 0),
        ...(estimatedDeliveryMinutes !== undefined ? { estimatedDeliveryMinutes } : {}),
        ...(region ? { region } : {}),
        active: Boolean(data.active), ownerId: String(data.ownerId ?? ''),
        createdAt: timestampToIso(data.createdAt), updatedAt: timestampToIso(data.updatedAt),
      };
    },
    (items) => onData([...items].sort((a, b) => a.neighborhood.localeCompare(b.neighborhood, 'pt-BR'))),
    onError,
  );
}

/** Cadastra uma nova taxa de entrega por bairro/região. */
export async function createDeliveryZone(ownerId: string, input: DeliveryZoneInput): Promise<string> {
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      neighborhood: sanitizeText(input.neighborhood, VALIDATION_LIMITS.neighborhoodMax),
      feeCents: Math.trunc(input.feeCents),
      estimatedDeliveryMinutes: optMinutes(input.estimatedDeliveryMinutes) ?? null,
      region: optRegion(input.region) ?? null,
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
      estimatedDeliveryMinutes: optMinutes(input.estimatedDeliveryMinutes) ?? null,
      region: optRegion(input.region) ?? null,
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
    await updateDoc(doc(db, COLLECTION_NAME, id), { active, updatedAt: serverTimestamp() });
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
