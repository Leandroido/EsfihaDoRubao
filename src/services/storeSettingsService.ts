import { doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import {
  buildStoreSettingsWritePayload,
  isValidOperationDateIso,
  mapFirestoreDocToStoreSettings,
} from '@/src/utils/storeSettingsMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const DOC_PATH = 'settings/store';

/** Assina as configurações compartilhadas da loja (Pix, cozinha/entrega e turno operacional) em tempo real. */
export function subscribeStoreSettings(
  onData: (settings: StoreSettings | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snap) => {
      if (!snap.exists()) { onData(null); return; }
      onData(mapFirestoreDocToStoreSettings(snap.data(), timestampToIso));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, DOC_PATH);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/** Salva ou atualiza as configurações da loja com merge para preservar campos de outros cards. */
export async function saveStoreSettings(uid: string, input: StoreSettingsInput): Promise<void> {
  try {
    const payload = buildStoreSettingsWritePayload(uid, input, serverTimestamp());
    await setDoc(doc(db, 'settings', 'store'), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DOC_PATH);
  }
}

/** Abre o turno operacional da loja para a data informada (YYYY-MM-DD) usando merge. */
export async function openOperationalShift(dateStr: string, userId: string): Promise<void> {
  if (!isValidOperationDateIso(dateStr)) {
    throw new Error('Data operacional inválida. Use o formato YYYY-MM-DD.');
  }
  try {
    await setDoc(
      doc(db, 'settings', 'store'),
      {
        activeOperationDate: dateStr.trim(),
        shiftStatus: 'open',
        shiftOpenedAt: serverTimestamp(),
        updatedBy: userId,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DOC_PATH);
  }
}

/** Fecha o turno operacional atual da loja limpando data ativa e timestamp de abertura via merge. */
export async function closeOperationalShift(userId: string): Promise<void> {
  try {
    await setDoc(
      doc(db, 'settings', 'store'),
      {
        activeOperationDate: null,
        shiftStatus: 'closed',
        shiftOpenedAt: null,
        updatedBy: userId,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DOC_PATH);
  }
}
