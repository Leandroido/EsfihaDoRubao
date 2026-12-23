import { useState, type FormEvent } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { normalizeEmail, type InvitedUser, type InvitedUserInput, type UserRole } from '@/src/types/auth';

interface InvitedUsersTabProps {
  users: InvitedUser[];
  currentUserEmail?: string;
  loading: boolean;
  error: string | null;
  onInvite: (input: InvitedUserInput) => Promise<string | null>;
  onToggleActive: (email: string, active: boolean) => Promise<void>;
  onRemove: (email: string) => Promise<void>;
}

/** Painel exclusivo do administrador para convidar, ativar ou revogar contas Google da equipe. */
export function InvitedUsersTab({ users, currentUserEmail = '', loading, error, onInvite, onToggleActive, onRemove }: InvitedUsersTabProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('atendente');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    const err = await onInvite({ name, email, role, active: true });
    setSaving(false);
    if (err) { setFormError(err); return; }
    setName('');
    setEmail('');
    setRole('atendente');
  };

  return (
    <div className="w-full min-w-0 space-y-5">
      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
        <h2 className="text-base font-bold text-[#1E1916]">Convidar conta Google</h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-12">
          <input type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome (ex.: João Caixa)" className="min-h-[44px] rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none sm:col-span-4" />
          <input type="email" required maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colaborador@gmail.com" className="min-h-[44px] rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none sm:col-span-4" />
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="min-h-[44px] rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none sm:col-span-2">
            <option value="atendente">Atendente</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit" disabled={saving} className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#B73116] px-4 text-xs font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60 sm:col-span-2">
            <UserPlus className="h-4 w-4" />
            {saving ? 'Salvando' : 'Convidar'}
          </button>
        </div>

        {(formError || error) && (
          <p role="alert" className="mt-3 rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">
            {formError ?? error}
          </p>
        )}
      </form>

      <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4 sm:p-5">
        <h2 className="text-base font-bold text-[#1E1916]">Usuários autorizados</h2>
        <p className="mt-1 text-xs text-[#5C534E]">O acesso é validado exclusivamente pelos registros ativos desta lista.</p>

        {loading ? (
          <p className="py-8 text-center text-sm text-[#5C534E]">Carregando convidados...</p>
        ) : users.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5C534E]">Nenhum usuário convidado cadastrado.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#F0ECE6]">
            {users.map((user) => {
              const isSelf = Boolean(currentUserEmail && normalizeEmail(user.email) === normalizeEmail(currentUserEmail));
              const isProtected = Boolean(user.isPrimaryOwner || isSelf);
              return (
                <li key={user.email} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm font-semibold ${user.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>{user.name}</p>
                      {user.isPrimaryOwner && (
                        <span className="rounded bg-[#FDF2EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#B73116]">Proprietário</span>
                      )}
                      {isSelf && (
                        <span className="rounded bg-[#F5F5F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#5C534E]">Você</span>
                      )}
                    </div>
                    <p className="text-xs text-[#5C534E]">
                      <span className="font-mono">{user.email}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{user.role === 'admin' ? 'Admin' : 'Atendente'}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{user.active ? 'Ativo' : 'Bloqueado'}</span>
                    </p>
                  </div>
                  {!isProtected && (
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => void onToggleActive(user.email, !user.active)} className="min-h-[38px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]">
                        {user.active ? 'Revogar' : 'Reativar'}
                      </button>
                      <button type="button" aria-label={`Remover ${user.email}`} onClick={() => void onRemove(user.email)} className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#E6E2DC] text-[#5C534E] hover:bg-[#FDF2EE] hover:text-[#B73116]">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
