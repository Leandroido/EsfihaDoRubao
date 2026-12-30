import { doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const DOC_PATH = 'settings/store';

const optPositiveNum = (v: unknown, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? v : undefined;

const optNonNegInt = (v: unknown, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.trunc(v) : undefined;

/** Assina as configurações compartilhadas da loja (Pix e parâmetros de preparo/entrega) em tempo real. */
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
      const storeAddress = typeof data.storeAddress === 'string' ? data.storeAddress.trim() : '';
      const basePrepMinutes = optNonNegInt(data.basePrepMinutes, 180);
      const kitchenCapacityPerMin = optPositiveNum(data.kitchenCapacityPerMin, 100);
      const defaultDeliveryMinutes = optPositiveNum(data.defaultDeliveryMinutes, 240);
      const queueResetGapMinutes = optPositiveNum(data.queueResetGapMinutes, 240);
      onData({
        pixKey: String(data.pixKey ?? ''),
        pixMerchantName: String(data.pixMerchantName ?? ''),
        pixMerchantCity: String(data.pixMerchantCity ?? ''),
        ...(storeAddress ? { storeAddress } : {}),
        ...(basePrepMinutes !== undefined ? { basePrepMinutes } : {}),
        ...(kitchenCapacityPerMin !== undefined ? { kitchenCapacityPerMin } : {}),
        ...(defaultDeliveryMinutes !== undefined ? { defaultDeliveryMinutes } : {}),
        ...(queueResetGapMinutes !== undefined ? { queueResetGapMinutes } : {}),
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

/** Salva ou atualiza as configurações da loja com merge para preservar campos de outros cards. */
export async function saveStoreSettings(uid: string, input: StoreSettingsInput): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      pixKey: sanitizeText(input.pixKey, VALIDATION_LIMITS.pixKeyMax),
      pixMerchantName: sanitizeText(input.pixMerchantName, VALIDATION_LIMITS.pixMerchantNameMax),
      pixMerchantCity: sanitizeText(input.pixMerchantCity, VALIDATION_LIMITS.pixMerchantCityMax),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (input.storeAddress !== undefined) {
      payload.storeAddress = sanitizeText(input.storeAddress, 200);
    }
    if (input.basePrepMinutes !== undefined) {
      payload.basePrepMinutes = optNonNegInt(input.basePrepMinutes, 180) ?? null;
    }
    if (input.kitchenCapacityPerMin !== undefined) {
      payload.kitchenCapacityPerMin = optPositiveNum(input.kitchenCapacityPerMin, 100) ?? null;
    }
    if (input.defaultDeliveryMinutes !== undefined) {
      payload.defaultDeliveryMinutes = optPositiveNum(Math.trunc(input.defaultDeliveryMinutes), 240) ?? null;
    }
    if (input.queueResetGapMinutes !== undefined) {
      payload.queueResetGapMinutes = optPositiveNum(Math.trunc(input.queueResetGapMinutes), 240) ?? null;
    }
    await setDoc(doc(db, 'settings', 'store'), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DOC_PATH);
  }
}
