import { doc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const DOC_PATH = 'settings/store';

type NumericKey =
  | 'basePrepMinutes' | 'kitchenCapacityPerMin' | 'defaultDeliveryMinutes' | 'queueResetGapMinutes'
  | 'esfihasPerTray' | 'ovenTrayCapacity' | 'trayPrepMinutes' | 'prepStaffCount'
  | 'ovenBakeMinutes' | 'packagingMinutes';
type NumKind = 'posNum' | 'posInt' | 'nonNegInt';

const NUMERIC_FIELDS: ReadonlyArray<readonly [NumericKey, NumKind, number]> = [
  ['basePrepMinutes', 'nonNegInt', 180],
  ['kitchenCapacityPerMin', 'posNum', 100],
  ['defaultDeliveryMinutes', 'posInt', 240],
  ['queueResetGapMinutes', 'posInt', 240],
  ['esfihasPerTray', 'posInt', 100],
  ['ovenTrayCapacity', 'posInt', 50],
  ['trayPrepMinutes', 'posInt', 180],
  ['prepStaffCount', 'posInt', 20],
  ['ovenBakeMinutes', 'posInt', 120],
  ['packagingMinutes', 'nonNegInt', 60],
];

const parseNum = (v: unknown, kind: NumKind, max: number): number | undefined => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v > max) return undefined;
  if (kind === 'posNum') return v > 0 ? v : undefined;
  if (kind === 'posInt') { const n = Math.trunc(v); return n > 0 ? n : undefined; }
  return v >= 0 ? Math.trunc(v) : undefined;
};

/** Assina as configurações compartilhadas da loja (Pix e parâmetros de cozinha/entrega) em tempo real. */
export function subscribeStoreSettings(
  onData: (settings: StoreSettings | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snap) => {
      if (!snap.exists()) { onData(null); return; }
      const data = snap.data();
      const storeAddress = typeof data.storeAddress === 'string' ? data.storeAddress.trim() : '';
      const numeric: Partial<Record<NumericKey, number>> = {};
      for (const [key, kind, max] of NUMERIC_FIELDS) {
        const parsed = parseNum(data[key], kind, max);
        if (parsed !== undefined) numeric[key] = parsed;
      }
      onData({
        pixKey: String(data.pixKey ?? ''),
        pixMerchantName: String(data.pixMerchantName ?? ''),
        pixMerchantCity: String(data.pixMerchantCity ?? ''),
        ...(storeAddress ? { storeAddress } : {}),
        ...numeric,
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
    if (input.storeAddress !== undefined) payload.storeAddress = sanitizeText(input.storeAddress, 200);
    for (const [key, kind, max] of NUMERIC_FIELDS) {
      if (input[key] !== undefined) payload[key] = parseNum(input[key], kind, max) ?? null;
    }
    await setDoc(doc(db, 'settings', 'store'), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DOC_PATH);
  }
}
