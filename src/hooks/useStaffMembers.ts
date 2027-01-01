import { useEffect, useState } from 'react';
import {
  createStaffMember, deleteStaffMember, subscribeStaffMembers, toggleStaffMemberActive, updateStaffMember,
} from '@/src/services/staffMemberService';
import type { StaffMember, StaffMemberInput } from '@/src/types/staff';
import { validateStaffMemberInput } from '@/src/utils/staffMath';

/** Gerencia o cadastro administrativo de membros da equipe em tempo real. */
export function useStaffMembers(ownerId: string | undefined, enabled: boolean) {
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !enabled) {
      setStaffMembers([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribeStaffMembers(
      (items) => { setStaffMembers(items); setLoading(false); },
      () => { setError('Erro ao carregar membros da equipe.'); setLoading(false); },
    );
  }, [ownerId, enabled]);

  const saveStaffMember = async (input: StaffMemberInput, editingId?: string): Promise<string | null> => {
    if (!ownerId || !enabled) return 'Acesso restrito a administradores.';
    const err = validateStaffMemberInput(input);
    if (err) return err;
    try {
      if (editingId) await updateStaffMember(editingId, input);
      else await createStaffMember(ownerId, input);
      return null;
    } catch {
      return 'Erro ao salvar membro da equipe. Tente novamente.';
    }
  };

  const setStaffMemberActive = async (id: string, active: boolean) => {
    try { await toggleStaffMemberActive(id, active); }
    catch { setError('Erro ao atualizar status do membro da equipe.'); }
  };

  const removeStaffMember = async (id: string) => {
    try { await deleteStaffMember(id); }
    catch { setError('Erro ao excluir membro da equipe.'); }
  };

  return { staffMembers, loading, error, saveStaffMember, setStaffMemberActive, removeStaffMember };
}
