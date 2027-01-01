import { useEffect, useState } from 'react';
import { fetchLatestDailyStaffBefore } from '@/src/services/dailyStaffOps';
import { createDailyStaff } from '@/src/services/dailyStaffService';
import type { StaffMember, StaffRole } from '@/src/types/staff';
import { getLocalDateIso } from '@/src/utils/date';
import { formatCentsToInput } from '@/src/utils/currency';
import { isValidOperationDateIso } from '@/src/utils/storeSettingsMapper';

export interface OpenShiftDraftItem {
  staffMemberId: string;
  staffName: string;
  staffRole: StaffRole;
  rateText: string;
  notes: string;
}

interface UseOpenShiftDraftParams {
  open: boolean;
  ownerId: string;
  staffMembers: StaffMember[];
  onOpenShift: (dateStr: string) => Promise<string | null>;
  onSuccess: () => void;
}

/** Gerencia data do turno e rascunho de equipe do dia durante a abertura do serviço. */
export function useOpenShiftDraft({
  open, ownerId, staffMembers, onOpenShift, onSuccess,
}: UseOpenShiftDraftParams) {
  const [dateIso, setDateIso] = useState(() => getLocalDateIso());
  const [draftItems, setDraftItems] = useState<OpenShiftDraftItem[]>([]);
  const [copying, setCopying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDateIso(getLocalDateIso()); setDraftItems([]); setNotice(null); setError(null);
  }, [open]);

  const addDraftItem = (item: OpenShiftDraftItem): boolean => {
    if (draftItems.some((e) => e.staffMemberId === item.staffMemberId)) {
      setError(`${item.staffName} já está na equipe deste turno.`); return false;
    }
    setError(null); setDraftItems((prev) => [...prev, item]); return true;
  };
  const updateDraftRate = (staffMemberId: string, rateText: string) =>
    setDraftItems((prev) => prev.map((item) => (item.staffMemberId === staffMemberId ? { ...item, rateText } : item)));
  const removeDraftItem = (staffMemberId: string) =>
    setDraftItems((prev) => prev.filter((item) => item.staffMemberId !== staffMemberId));

  const copyFromLastShift = async () => {
    if (!isValidOperationDateIso(dateIso)) { setError('Informe uma data válida antes de copiar.'); return; }
    setCopying(true); setError(null); setNotice(null);
    try {
      const latest = await fetchLatestDailyStaffBefore(dateIso);
      if (!latest || latest.entries.length === 0) {
        setNotice('Nenhum turno anterior com equipe encontrada.');
        return;
      }
      const activeById = new Map(staffMembers.filter((m) => m.active).map((m) => [m.id, m]));
      const existingIds = new Set(draftItems.map((item) => item.staffMemberId));
      const copied: OpenShiftDraftItem[] = [];
      for (const entry of latest.entries) {
        const member = activeById.get(entry.staffMemberId);
        if (!member || existingIds.has(member.id)) continue;
        existingIds.add(member.id);
        copied.push({
          staffMemberId: member.id,
          staffName: member.name,
          staffRole: member.role,
          rateText: entry.dailyRateCents > 0 ? formatCentsToInput(entry.dailyRateCents) : '0,00',
          notes: entry.notes,
        });
      }
      if (copied.length > 0) setDraftItems((prev) => [...prev, ...copied]);
      setNotice(copied.length > 0
        ? `${copied.length} membro(s) copiado(s) do último turno (${latest.dateIso.split('-').reverse().join('/')}).`
        : 'Toda a equipe ativa do último turno já está na lista.');
    } catch {
      setError('Erro ao copiar equipe do último turno.');
    } finally {
      setCopying(false);
    }
  };

  const confirmOpen = async (parseRate: (text: string) => number | null) => {
    if (!isValidOperationDateIso(dateIso)) { setError('Informe uma data válida para o turno.'); return; }
    const parsedEntries = draftItems.map((item) => ({ item, cents: item.rateText.trim() === '' ? 0 : parseRate(item.rateText) }));
    if (parsedEntries.some((entry) => entry.cents === null || entry.cents < 0)) {
      setError('Revise os valores de diária da equipe antes de abrir o serviço.');
      return;
    }
    setSubmitting(true); setError(null);
    const shiftError = await onOpenShift(dateIso);
    if (shiftError) { setSubmitting(false); setError(shiftError); return; }
    try {
      await Promise.all(parsedEntries.map(({ item, cents }) => createDailyStaff(ownerId, {
        operationDate: dateIso, staffMemberId: item.staffMemberId, staffName: item.staffName,
        staffRole: item.staffRole, dailyRateCents: cents ?? 0, notes: item.notes,
      })));
      onSuccess();
    } catch {
      setError('Turno aberto, mas houve erro ao salvar parte da equipe. Confira em Equipe do dia.');
    } finally {
      setSubmitting(false);
    }
  };

  return {
    dateIso, setDateIso, draftItems, copying, submitting, notice, error,
    setError, addDraftItem, updateDraftRate, removeDraftItem, copyFromLastShift, confirmOpen,
  };
}
