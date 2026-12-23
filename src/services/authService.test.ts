import { describe, expect, it, vi } from 'vitest';

const { signInWithPopupMock } = vi.hoisted(() => ({
  signInWithPopupMock: vi.fn(async () => ({ user: { uid: 'u1' } })),
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {
    setCustomParameters = vi.fn();
  },
  onAuthStateChanged: vi.fn(),
  signInWithPopup: signInWithPopupMock,
  signOut: vi.fn(),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { app: { options: { projectId: 'esfihadorubao' } } },
}));

import { getAuthErrorDiagnostic, mapAuthErrorMessage, signInWithGoogle } from './authService';

describe('authService', () => {
  it('traduz códigos de erro do login Google para português claro', () => {
    expect(mapAuthErrorMessage({ code: 'auth/popup-closed-by-user' })).toContain('cancelado');
    expect(mapAuthErrorMessage({ code: 'auth/popup-blocked' })).toContain('bloqueou');
    expect(mapAuthErrorMessage({ code: 'auth/account-exists-with-different-credential' })).toContain('vinculada');
    expect(mapAuthErrorMessage(new Error('desconhecido'))).toContain('Google');
  });

  it('usa exclusivamente signInWithPopup e registra o projectId ativo no console', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const user = await signInWithGoogle();
    expect(user).toEqual({ uid: 'u1' });
    expect(signInWithPopupMock).toHaveBeenCalledTimes(1);
    expect(infoSpy).toHaveBeenCalledWith(expect.stringContaining('projeto Firebase'), 'esfihadorubao');
    infoSpy.mockRestore();
  });

  it('retorna diagnóstico temporário com code, message e hostname', () => {
    const details = getAuthErrorDiagnostic({ code: 'auth/unauthorized-domain', message: 'Domain not authorized' });
    expect(details).toContain('code: auth/unauthorized-domain');
    expect(details).toContain('message: Domain not authorized');
    expect(details).toContain(`hostname: ${window.location.hostname}`);
  });
});
