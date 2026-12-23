import { useEffect, useState } from 'react';
import {
  inviteUser,
  removeInvitedUser,
  subscribeInvitedUsers,
  toggleInvitedUserActive,
} from '@/src/services/invitedUsersService';
import { normalizeEmail, type InvitedUser, type InvitedUserInput } from '@/src/types/auth';

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

/** Valida os campos do convite de usuário Google. */
export function validateInvitedUserInput(input: InvitedUserInput): string | null {
  const email = normalizeEmail(input.email);
  if (!EMAIL_PATTERN.test(email) || email.length > 120) {
    return 'Informe um e-mail Google válido.';
  }
  if (input.name.trim().length < 2 || input.name.trim().length > 80) {
    return 'Informe o nome do colaborador (mínimo 2 caracteres).';
  }
  return null;
}

/**
 * Gerencia a lista de usuários Google convidados (somente administrador).
 */
export function useInvitedUsers(adminUid: string | undefined, enabled: boolean) {
  const [users, setUsers] = useState<InvitedUser[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !adminUid) {
      setUsers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribeInvitedUsers(
      (data) => { setUsers(data); setLoading(false); },
      () => { setError('Não foi possível carregar os usuários convidados.'); setLoading(false); },
    );
  }, [adminUid, enabled]);

  const addInvitedUser = async (input: InvitedUserInput): Promise<string | null> => {
    if (!adminUid) return 'Usuário não autenticado.';
    const validationError = validateInvitedUserInput(input);
    if (validationError) return validationError;
    try {
      await inviteUser(adminUid, input);
      return null;
    } catch {
      return 'Erro ao convidar usuário. Verifique sua conexão.';
    }
  };

  const setInvitedActive = async (email: string, active: boolean) => {
    try { await toggleInvitedUserActive(email, active); }
    catch { setError('Erro ao atualizar status do usuário.'); }
  };

  const deleteInvited = async (email: string) => {
    try { await removeInvitedUser(email); }
    catch { setError('Erro ao remover convite.'); }
  };

  return { users, loading, error, addInvitedUser, setInvitedActive, deleteInvited };
}
