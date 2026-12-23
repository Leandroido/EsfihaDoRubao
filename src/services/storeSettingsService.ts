import { doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const DOC_PATH = 'settings/store';

/** Assina as configurações Pix compartilhadas da loja em tempo real. */
export function subscribeStoreSettings(
  onData: (settings: StoreSettings | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        pixKey: String(data.pixKey ?? ''),
        pixMerchantName: String(data.pixMerchantName ?? ''),
        pixMerchantCity: String(data.pixMerchantCity ?? ''),
        updatedBy: String(data.updatedBy ?? ''),
        updatedAt: timestampToIso(data.updatedAt),
      });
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

/** Salva ou atualiza as configurações da conta Pix (somente administrador). */
export async function saveStoreSettings(uid: string, input: StoreSettingsInput): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'store'), {
      pixKey: sanitizeText(input.pixKey, VALIDATION_LIMITS.pixKeyMax),
      pixMerchantName: sanitizeText(input.pixMerchantName, VALIDATION_LIMITS.pixMerchantNameMax),
      pixMerchantCity: sanitizeText(input.pixMerchantCity, VALIDATION_LIMITS.pixMerchantCityMax),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DOC_PATH);
  }
}
