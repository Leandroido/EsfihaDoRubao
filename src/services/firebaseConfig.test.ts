import { describe, expect, it } from 'vitest';
import { resolveFirebaseOptions, resolveFirestoreDatabaseId } from './firebaseConfig';

describe('firebaseConfig', () => {
  it('prioriza variáveis VITE_FIREBASE_* quando preenchidas', () => {
    const config = resolveFirebaseOptions({
      VITE_FIREBASE_API_KEY: 'key-123',
      VITE_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-proj',
      VITE_FIREBASE_STORAGE_BUCKET: 'demo.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '999',
      VITE_FIREBASE_APP_ID: '1:999:web:abc',
    });
    expect(config).toEqual({
      apiKey: 'key-123',
      authDomain: 'demo.firebaseapp.com',
      projectId: 'demo-proj',
      storageBucket: 'demo.appspot.com',
      messagingSenderId: '999',
      appId: '1:999:web:abc',
    });
  });

  it('normaliza databaseId padrão para projeto externo e para o projeto provisionado', () => {
    expect(
      resolveFirestoreDatabaseId({
        VITE_FIREBASE_API_KEY: 'key-123',
        VITE_FIREBASE_PROJECT_ID: 'outro-projeto',
        VITE_FIREBASE_APP_ID: '1:999:web:abc',
      }),
    ).toBe('(default)');
    expect(
      resolveFirestoreDatabaseId({
        VITE_FIREBASE_API_KEY: 'key-123',
        VITE_FIREBASE_PROJECT_ID: 'outro-projeto',
        VITE_FIREBASE_APP_ID: '1:999:web:abc',
        VITE_FIREBASE_DATABASE_ID: 'default',
      }),
    ).toBe('(default)');
    expect(
      resolveFirestoreDatabaseId({
        VITE_FIREBASE_API_KEY: 'key-123',
        VITE_FIREBASE_PROJECT_ID: 'outro-projeto',
        VITE_FIREBASE_APP_ID: '1:999:web:abc',
        VITE_FIREBASE_DATABASE_ID: 'custom-db',
      }),
    ).toBe('custom-db');
    expect(
      resolveFirestoreDatabaseId({
        VITE_FIREBASE_DATABASE_ID: 'default',
      }),
    ).toBeTruthy();
    expect(
      resolveFirestoreDatabaseId({
        VITE_FIREBASE_DATABASE_ID: 'default',
      }),
    ).not.toBe('default');
  });

  it('usa firebase-applet-config.json quando env vars não estão preenchidas', () => {
    const config = resolveFirebaseOptions({});
    expect(config.projectId).toBeTruthy();
    expect(config.appId).toBeTruthy();
  });
});
