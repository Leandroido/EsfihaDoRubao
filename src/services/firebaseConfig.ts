import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import { resolveFirebaseOptions, resolveFirestoreDatabaseId } from './firebaseOptionsResolver';

export { resolveFirebaseOptions, resolveFirestoreDatabaseId } from './firebaseOptionsResolver';

function createFirestoreInstance(firebaseApp: ReturnType<typeof initializeApp>): Firestore {
  const databaseId = resolveFirestoreDatabaseId();
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return getFirestore(firebaseApp, databaseId);
  }
  setLogLevel('silent');
  try {
    return initializeFirestore(
      firebaseApp,
      {
        experimentalForceLongPolling: true,
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      },
      databaseId,
    );
  } catch {
    return getFirestore(firebaseApp, databaseId);
  }
}

const app = initializeApp(resolveFirebaseOptions());

/** Instância principal do Firebase Auth. */
export const auth = getAuth(app);

/** Instância principal do Firestore vinculada ao databaseId ativo com cache offline persistente. */
export const db = createFirestoreInstance(app);

/** Converte Timestamp do Firestore ou string em ISO string segura. */
export function timestampToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date(0).toISOString();
}

/** Tenta aquecer a conexão inicial com o Firestore sem gerar falso erro quando o cliente está offline. */
export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // O app já opera com cache offline persistente e exibe OfflineBanner quando aplicável.
  }
}
