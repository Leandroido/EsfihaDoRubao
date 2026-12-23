import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { auth } from './firebaseConfig';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/** Autentica exclusivamente com conta Google via popup (compatível com iframe e PWA). */
export async function signInWithGoogle(): Promise<User> {
  console.info('[Auth] Tentando login Google no projeto Firebase:', auth.app.options.projectId);
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

/** Encerra a sessão atual do usuário. */
export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

/** Assina mudanças de estado da autenticação. */
export function subscribeAuthState(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

/** Traduz códigos de erro do login Google para mensagens claras em português. */
export function mapAuthErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Login com Google cancelado.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login. Permita popups e tente novamente.';
    case 'auth/account-exists-with-different-credential':
      return 'Esta conta já está vinculada a outro método de acesso.';
    default:
      return 'Não foi possível entrar com sua conta Google. Tente novamente.';
  }
}

/** Formata diagnóstico temporário do erro de autenticação com código, mensagem e hostname. */
export function getAuthErrorDiagnostic(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'sem código';
  const message =
    error instanceof Error
      ? error.message
      : error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : String(error);
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'n/a';
  return `code: ${code}\nmessage: ${message}\nhostname: ${hostname}`;
}
