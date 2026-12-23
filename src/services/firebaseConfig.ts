import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';
import { recordErrorLog } from './errorLogService';

interface EnvFirebaseValues {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
}

/**
 * Monta a configuração essencial do Firebase.
 * Prioriza variáveis VITE_FIREBASE_* e usa firebase-applet-config.json como padrão.
 */
export function resolveFirebaseOptions(env: EnvFirebaseValues = import.meta.env): FirebaseOptions {
  if (env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    };
  }
  return {
    apiKey: appletConfig.apiKey,
    authDomain: appletConfig.authDomain,
    projectId: appletConfig.projectId,
    storageBucket: appletConfig.storageBucket,
    messagingSenderId: appletConfig.messagingSenderId,
    appId: appletConfig.appId,
  };
}

/** Resolve o databaseId do Firestore evitando nomes inválidos como "default" sem parênteses. */
export function resolveFirestoreDatabaseId(env: EnvFirebaseValues = import.meta.env): string {
  const activeProjectId = resolveFirebaseOptions(env).projectId;
  const rawDbId = env.VITE_FIREBASE_DATABASE_ID?.trim();
  const isDefaultAlias = !rawDbId || rawDbId === 'default' || rawDbId === '(default)';
  if (activeProjectId === appletConfig.projectId) {
    return isDefaultAlias ? appletConfig.firestoreDatabaseId : rawDbId;
  }
  return isDefaultAlias ? '(default)' : rawDbId;
}

function createFirestoreInstance(firebaseApp: ReturnType<typeof initializeApp>): Firestore {
  const databaseId = resolveFirestoreDatabaseId();
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return getFirestore(firebaseApp, databaseId);
  }
  try {
    return initializeFirestore(
      firebaseApp,
      {
        experimentalForceLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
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
