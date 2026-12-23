/** Papel atribuído ao usuário convidado na operação da esfiharia. */
export type UserRole = 'admin' | 'atendente';

/**
 * Registro de usuário Google autorizado na lista de convidados do Firestore.
 * O ID do documento é o e-mail em letras minúsculas.
 */
export interface InvitedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  isPrimaryOwner?: boolean;
  invitedBy: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada para convidar ou editar um usuário autorizado. */
export interface InvitedUserInput {
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
}

/** Normaliza o e-mail para minúsculas sem espaços extras. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
