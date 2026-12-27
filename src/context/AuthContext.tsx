import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import type { UserRole } from '@/src/types/auth';
import { signOutUser, subscribeAuthState } from '@/src/services/authService';
import { testConnection } from '@/src/services/firebaseConfig';
import { checkUserAccess } from '@/src/services/invitedUsersService';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAuthorized: boolean;
  isAdmin: boolean;
  role: UserRole | null;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Provedor global de autenticação Google restrita a usuários convidados. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [role, setRole] = useState<UserRole | null>(null);

  useEffect(() => {
    void testConnection();
    const unsubscribe = subscribeAuthState((currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAuthorized(false);
        setIsAdmin(false);
        setRole(null);
        setAuthReady(true);
        return;
      }
      void checkUserAccess(currentUser.email, {
        uid: currentUser.uid,
        displayName: currentUser.displayName,
        emailVerified: currentUser.emailVerified,
      })
        .then((access) => {
          setIsAuthorized(access.authorized && currentUser.emailVerified);
          setIsAdmin(access.isAdmin && currentUser.emailVerified);
          setRole(access.role);
          setAuthReady(true);
        })
        .catch(() => {
          setIsAuthorized(false);
          setIsAdmin(false);
          setRole(null);
          setAuthReady(true);
        });
    });
    return unsubscribe;
  }, []);

  const logout = async () => {
    await signOutUser();
  };

  return (
    <AuthContext.Provider value={{ user, authReady, isAuthorized, isAdmin, role, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Hook de acesso ao estado global de autenticação e permissão. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
