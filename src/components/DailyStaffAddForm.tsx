import { useState, type FormEvent } from 'react';
import { AlertTriangle, Copy } from 'lucide-react';
import type { DailyStaffEntry, DailyStaffInput, StaffMember } from '@/src/types/staff';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { STAFF_ROLE_LABELS } from '@/src/utils/staffMath';

interface DailyStaffAddFormProps {
  dateIso: string;
  activeMembers: StaffMember[];
  existingEntries: DailyStaffEntry[];
  onAdd: (input: DailyStaffInput) => Promise<string | null>;
  onCopyPrevious?: () => void;
  copying?: boolean;
  onError: (msg: string | null) => void;
}

/** Formulário de escala diária da equipe com alerta de duplicidade e atalho de cópia do último dia. */
export function DailyStaffAddForm({
  dateIso, activeMembers, existingEntries, onAdd, onCopyPrevious, copying = false, onError,
}: DailyStaffAddFormProps) {
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [rateText, setRateText] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedMember = activeMembers.find((item) => item.id === selectedMemberId);
  const duplicateEntry = selectedMemberId
    ? existingEntries.find((entry) => entry.staffMemberId === selectedMemberId)
    : undefined;

  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    onError(null);
    const chosen = activeMembers.find((item) => item.id === memberId);
    setRateText(chosen && chosen.defaultDailyRateCents > 0 ? formatCentsToInput(chosen.defaultDailyRateCents) : '0,00');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedMember) { onError('Selecione um membro da equipe.'); return; }
    const dailyRateCents = rateText.trim() === '' ? 0 : parseReaisToCents(rateText);
    if (dailyRateCents === null || dailyRateCents < 0) { onError('Informe uma diária válida (zero ou maior).'); return; }
    setSaving(true);
    onError(null);
    const err = await onAdd({
      operationDate: dateIso, staffMemberId: selectedMember.id, staffName: selectedMember.name,
      staffRole: selectedMember.role, dailyRateCents, notes: notes.trim(),
    });
    setSaving(false);
    if (err) { onError(err); return; }
    setSelectedMemberId(''); setRateText(''); setNotes('');
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2.5 rounded-xl border border-[#E6E2DC] p-3">
      {onCopyPrevious && activeMembers.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button" disabled={copying} onClick={onCopyPrevious}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 text-[11px] font-semibold text-[#5C534E] hover:border-[#B73116] hover:text-[#B73116] disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" />
            {copying ? 'Copiando...' : 'Copiar do último dia'}
          </button>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-[1fr_120px]">
        <select aria-label="Selecionar membro da equipe" value={selectedMemberId} onChange={(e) => handleSelectMember(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-medium text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none">
          <option value="">Selecione um membro...</option>
          {activeMembers.map((item) => (
            <option key={item.id} value={item.id}>{item.name} — {STAFF_ROLE_LABELS[item.role]}</option>
          ))}
        </select>
        <input aria-label="Valor da diária" type="text" inputMode="decimal" value={rateText} onChange={(e) => setRateText(e.target.value)} placeholder="Diária (R$ 0,00)" className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-xs text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none" />
      </div>

      {duplicateEntry && (
        <p role="status" className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Atenção: já existe um lançamento de {duplicateEntry.staffName} neste dia.
        </p>
      )}

      <div className="flex gap-2">
        <input aria-label="Observação da escala" type="text" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observação (opcional)" className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        <button type="submit" disabled={saving || activeMembers.length === 0} className="min-h-[40px] shrink-0 rounded-xl bg-[#B73116] px-3.5 text-xs font-bold text-white hover:bg-[#962610] disabled:opacity-50">
          {saving ? 'Salvando...' : 'Escalar'}
        </button>
      </div>
      {activeMembers.length === 0 && (
        <p className="text-[11px] text-[#5C534E]">Cadastre membros ativos em <strong>Cadastros &gt; Equipe</strong> para escalá-los aqui.</p>
      )}
    </form>
  );
}
