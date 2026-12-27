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
import { recordErrorLog } from './errorLogService';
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

/** Verifica conectividade inicial com o Firestore no boot do app. */
export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      recordErrorLog({
        source: 'firestore',
        message: 'Não foi possível alcançar o Firestore na inicialização (operando offline).',
        details: error.message,
      });
    }
  }
}
