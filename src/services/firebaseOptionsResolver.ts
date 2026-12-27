import type { FirebaseOptions } from 'firebase/app';
import appletConfig from '../../firebase-applet-config.json';

export interface EnvFirebaseValues {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
}

/** Monta a configuração do Firebase priorizando variáveis VITE_FIREBASE_* e usando firebase-applet-config.json. */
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
