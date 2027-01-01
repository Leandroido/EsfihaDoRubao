import { useState, type FormEvent } from 'react';
import { Calendar, Copy, Play, Trash2, X } from 'lucide-react';
import { useOpenShiftDraft } from '@/src/hooks/useOpenShiftDraft';
import type { StaffMember } from '@/src/types/staff';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { STAFF_ROLE_LABELS } from '@/src/utils/staffMath';

interface OpenShiftModalProps {
  open: boolean;
  ownerId: string;
  staffMembers: StaffMember[];
  onOpenShift: (dateStr: string) => Promise<string | null>;
  onClose: () => void;
}

/** Modal administrativo para confirmar a data do turno e montar a equipe do dia ao abrir o serviço. */
export function OpenShiftModal({
  open, ownerId, staffMembers, onOpenShift, onClose,
}: OpenShiftModalProps) {
  const activeMembers = staffMembers.filter((m) => m.active);
  const draft = useOpenShiftDraft({ open, ownerId, staffMembers, onOpenShift, onSuccess: onClose });
  const [selectedId, setSelectedId] = useState('');
  const [rateText, setRateText] = useState('');

  if (!open) return null;

  const handleSelectMember = (memberId: string) => {
    setSelectedId(memberId);
    draft.setError(null);
    const chosen = activeMembers.find((m) => m.id === memberId);
    setRateText(chosen && chosen.defaultDailyRateCents > 0 ? formatCentsToInput(chosen.defaultDailyRateCents) : '0,00');
  };

  const handleAddMember = (event: FormEvent) => {
    event.preventDefault();
    const chosen = activeMembers.find((m) => m.id === selectedId);
    if (!chosen) { draft.setError('Selecione um membro da equipe.'); return; }
    const cents = rateText.trim() === '' ? 0 : parseReaisToCents(rateText);
    if (cents === null || cents < 0) { draft.setError('Informe uma diária válida (zero ou maior).'); return; }
    if (draft.addDraftItem({
      staffMemberId: chosen.id, staffName: chosen.name, staffRole: chosen.role,
      rateText: cents > 0 ? formatCentsToInput(cents) : '0,00', notes: '',
    })) {
      setSelectedId(''); setRateText('');
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Abrir Serviço">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#F0EEE8] px-5 py-4">
          <div className="flex items-center gap-2">
            <Play className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#1E1916]">Abrir Serviço</h2>
              <p className="text-xs text-[#5C534E]">Confirme a data do turno e monte a equipe do dia.</p>
            </div>
          </div>
          <button type="button" aria-label="Fechar" disabled={draft.submitting} onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4] disabled:opacity-50">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="space-y-1.5">
            <label htmlFor="open-shift-date" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E1916]">
              <Calendar className="h-3.5 w-3.5 text-[#B73116]" aria-hidden="true" />
              Data do Turno
            </label>
            <input
              id="open-shift-date" type="date" value={draft.dateIso} onChange={(e) => draft.setDateIso(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm font-semibold text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-2.5 rounded-xl border border-[#E6E2DC] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E1916]">Equipe do Dia</span>
              <button
                type="button" disabled={draft.copying || activeMembers.length === 0} onClick={() => void draft.copyFromLastShift()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 text-[11px] font-semibold text-[#5C534E] hover:border-[#B73116] hover:text-[#B73116] disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                {draft.copying ? 'Copiando...' : 'Copiar equipe do último turno'}
              </button>
            </div>

            <form onSubmit={handleAddMember} className="grid gap-2 sm:grid-cols-[1fr_104px_auto]">
              <select aria-label="Selecionar membro para o turno" value={selectedId} onChange={(e) => handleSelectMember(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 text-xs font-medium text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none">
                <option value="">Selecione um membro...</option>
                {activeMembers.map((m) => <option key={m.id} value={m.id}>{m.name} — {STAFF_ROLE_LABELS[m.role]}</option>)}
              </select>
              <input aria-label="Diária do membro no turno" type="text" inputMode="decimal" value={rateText} onChange={(e) => setRateText(e.target.value)} placeholder="Diária (0,00)" className="min-h-[40px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 font-mono text-xs text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none" />
              <button type="submit" disabled={activeMembers.length === 0} className="min-h-[40px] rounded-xl bg-[#1E1916] px-3 text-xs font-bold text-white hover:bg-[#3A322D] disabled:opacity-50">
                Adicionar
              </button>
            </form>

            {draft.draftItems.length === 0 ? (
              <p className="py-2 text-center text-[11px] text-[#78716C]">
                {activeMembers.length === 0 ? 'Nenhum membro ativo em Cadastros > Equipe.' : 'Nenhum membro adicionado ainda (você pode ajustar depois).'}
              </p>
            ) : (
              <ul className="divide-y divide-[#F0EEE8] rounded-xl border border-[#E6E2DC]">
                {draft.draftItems.map((item) => (
                  <li key={item.staffMemberId} className="flex items-center gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#1E1916]">{item.staffName}</p>
                      <p className="truncate text-[10px] text-[#78716C]">{STAFF_ROLE_LABELS[item.staffRole]}</p>
                    </div>
                    <input
                      type="text" inputMode="decimal" aria-label={`Diária de ${item.staffName}`} value={item.rateText}
                      onChange={(e) => draft.updateDraftRate(item.staffMemberId, e.target.value)}
                      className="min-h-[34px] w-20 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2 font-mono text-xs text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none"
                    />
                    <button type="button" aria-label={`Remover ${item.staffName}`} onClick={() => draft.removeDraftItem(item.staffMemberId)} className="flex h-8 w-8 items-center justify-center rounded-lg text-[#78716C] hover:bg-[#FDF2EE] hover:text-[#B73116]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {draft.notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">{draft.notice}</p>}
          {draft.error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{draft.error}</p>}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#F0EEE8] px-5 py-3.5 sm:flex-row sm:justify-end">
          <button type="button" disabled={draft.submitting} onClick={onClose} className="min-h-[42px] rounded-xl border border-[#E6E2DC] bg-white px-4 text-xs font-semibold text-[#44403C] hover:bg-[#F5F5F4] disabled:opacity-50">
            Cancelar
          </button>
          <button type="button" disabled={draft.submitting} onClick={() => void draft.confirmOpen(parseReaisToCents)} className="min-h-[42px] rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
            {draft.submitting ? 'Abrindo serviço...' : 'Confirmar abertura'}
          </button>
        </div>
      </div>
    </div>
  );
}
