import { useEffect, useMemo, useState } from 'react';
import { fetchLatestDailyStaffBefore } from '@/src/services/dailyStaffOps';
import {
  createDailyStaff, deleteDailyStaff, subscribeDailyStaffByDate, updateDailyStaff,
} from '@/src/services/dailyStaffService';
import type { DailyStaffEntry, DailyStaffInput, StaffMember } from '@/src/types/staff';
import { calculateDailyStaffTotalCents, validateDailyStaffInput } from '@/src/utils/staffMath';

/** Gerencia a escala e diárias da equipe de um dia específico em tempo real. */
export function useDailyStaff(ownerId: string | undefined, operationDate: string, enabled: boolean, isAdmin = true) {
  const [entries, setEntries] = useState<DailyStaffEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !enabled || !operationDate) {
      setEntries([]); setLoading(false); setError(null);
      return;
    }
    setLoading(true); setError(null);
    return subscribeDailyStaffByDate(
      operationDate,
      (items) => { setEntries(items); setLoading(false); },
      () => { setError('Erro ao carregar equipe do dia.'); setLoading(false); },
      isAdmin,
    );
  }, [ownerId, operationDate, enabled, isAdmin]);

  const totalCostCents = useMemo(() => calculateDailyStaffTotalCents(entries), [entries]);

  const addEntry = async (input: DailyStaffInput): Promise<string | null> => {
    if (!ownerId || !enabled || !isAdmin) return 'Acesso restrito a administradores.';
    const err = validateDailyStaffInput(input);
    if (err) return err;
    const existing = entries.find((item) => item.staffMemberId === input.staffMemberId);
    if (existing) {
      return existing.active !== false
        ? `${existing.staffName} já está escalado(a) neste dia.`
        : `${existing.staffName} já está na escala como Inativo(a). Use "Reativar" na lista abaixo.`;
    }
    try { await createDailyStaff(ownerId, input); return null; }
    catch { return 'Erro ao lançar membro na equipe do dia.'; }
  };

  const editEntry = async (
    id: string,
    patch: Partial<Pick<DailyStaffInput, 'staffName' | 'staffRole' | 'dailyRateCents' | 'notes' | 'active'>>,
  ): Promise<string | null> => {
    if (!ownerId || !enabled || !isAdmin) return 'Acesso restrito a administradores.';
    if (patch.dailyRateCents !== undefined && (!Number.isInteger(patch.dailyRateCents) || patch.dailyRateCents < 0)) {
      return 'Informe uma diária válida (zero ou maior).';
    }
    if (patch.notes !== undefined && patch.notes.trim().length > 200) {
      return 'Observação deve ter até 200 caracteres.';
    }
    try { await updateDailyStaff(id, patch); return null; }
    catch { return 'Erro ao atualizar dados da equipe no turno.'; }
  };

  const toggleEntryActive = async (id: string, active: boolean): Promise<string | null> => {
    if (!ownerId || !enabled || !isAdmin) return 'Acesso restrito a administradores.';
    try { await updateDailyStaff(id, { active }); return null; }
    catch { return 'Erro ao alterar disponibilidade do membro no turno.'; }
  };

  const removeEntry = async (id: string) => {
    try { await deleteDailyStaff(id); }
    catch { setError('Erro ao remover membro da equipe do dia.'); }
  };

  const copyFromPreviousDay = async (
    members: readonly StaffMember[],
  ): Promise<{ copiedCount: number; sourceDate?: string; error?: string }> => {
    if (!ownerId || !enabled || !isAdmin) return { copiedCount: 0, error: 'Acesso restrito a administradores.' };
    try {
      const latest = await fetchLatestDailyStaffBefore(operationDate);
      if (!latest || latest.entries.length === 0) return { copiedCount: 0 };
      const existingMemberIds = new Set(entries.map((item) => item.staffMemberId));
      const activeById = new Map(members.filter((m) => m.active).map((m) => [m.id, m]));
      const toCopy = latest.entries.filter((e) => !existingMemberIds.has(e.staffMemberId) && activeById.has(e.staffMemberId));
      await Promise.all(toCopy.map((entry) => {
        const member = activeById.get(entry.staffMemberId)!;
        return createDailyStaff(ownerId, {
          operationDate, staffMemberId: member.id, staffName: member.name,
          staffRole: member.role, dailyRateCents: entry.dailyRateCents, notes: entry.notes,
        });
      }));
      return { copiedCount: toCopy.length, sourceDate: latest.dateIso };
    } catch { return { copiedCount: 0, error: 'Erro ao copiar equipe do último dia.' }; }
  };

  return {
    entries, totalCostCents, loading, error,
    addEntry, editEntry, toggleEntryActive, removeEntry, copyFromPreviousDay,
  };
}
