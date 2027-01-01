import {
  addDoc, collection, deleteDoc, doc, documentId, orderBy, query, serverTimestamp, updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { StaffMember, StaffMemberInput } from '@/src/types/staff';
import { buildStaffMemberPayload, mapFirestoreDocToStaffMember } from '@/src/utils/staffMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { subscribeChunkedQuery } from './firestoreLivePagination';

const COLLECTION_NAME = 'staffMembers';

/** Assina em tempo real os membros da equipe cadastrados com carregamento por partes (admin). */
export function subscribeStaffMembers(
  onData: (items: StaffMember[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const baseQuery = query(collection(db, COLLECTION_NAME), orderBy(documentId()));
  return subscribeChunkedQuery(
    COLLECTION_NAME,
    baseQuery,
    (snap) => mapFirestoreDocToStaffMember(snap.id, snap.data(), timestampToIso),
    (items) => onData([...items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))),
    onError,
  );
}

/** Cadastra um novo membro da equipe. */
export async function createStaffMember(ownerId: string, input: StaffMemberInput): Promise<string> {
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      ...buildStaffMemberPayload(input),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

/** Atualiza dados de um membro da equipe existente. */
export async function updateStaffMember(id: string, input: StaffMemberInput): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      ...buildStaffMemberPayload(input),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
}

/** Ativa ou desativa um membro da equipe cadastrado. */
export async function toggleStaffMemberActive(id: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      active: Boolean(active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`);
  }
}

/** Remove permanentemente um membro da equipe (exclusivo admin). */
export async function deleteStaffMember(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${id}`);
  }
}
