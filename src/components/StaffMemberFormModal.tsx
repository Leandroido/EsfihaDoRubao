import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { StaffMember, StaffMemberInput, StaffRole } from '@/src/types/staff';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { STAFF_ROLE_LABELS, STAFF_ROLE_ORDER } from '@/src/utils/staffMath';

interface StaffMemberFormModalProps {
  open: boolean;
  editingMember: StaffMember | null;
  onSave: (input: StaffMemberInput, editingId?: string) => Promise<string | null>;
  onClose: () => void;
}

/** Modal administrativo de criação ou edição de membros da equipe. */
export function StaffMemberFormModal({ open, editingMember, onSave, onClose }: StaffMemberFormModalProps) {
  const nameRef = useAutoFocus<HTMLInputElement>(open);
  const [name, setName] = useState(editingMember?.name ?? '');
  const [role, setRole] = useState<StaffRole>(editingMember?.role ?? 'motoboy');
  const [defaultRateText, setDefaultRateText] = useState(
    editingMember && editingMember.defaultDailyRateCents > 0
      ? formatCentsToInput(editingMember.defaultDailyRateCents)
      : '',
  );
  const [active, setActive] = useState(editingMember?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = defaultRateText.trim();
    const parsedDefault = trimmed ? parseReaisToCents(trimmed) : 0;
    if (parsedDefault === null) {
      setError('Informe uma diária padrão válida (ex.: 80,00) ou deixe em branco.');
      return;
    }
    setSaving(true);
    const result = await onSave({ name, role, defaultDailyRateCents: parsedDefault, active }, editingMember?.id);
    setSaving(false);
    if (result) { setError(result); return; }
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">{editingMember ? 'Editar membro' : 'Novo membro'}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="staff-name" className="mb-1 block text-xs font-semibold text-[#5C534E]">Nome</label>
            <input
              id="staff-name" ref={nameRef} autoFocus type="text" required maxLength={80}
              value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Carlos"
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="staff-role" className="mb-1 block text-xs font-semibold text-[#5C534E]">Cargo</label>
              <select
                id="staff-role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}
                className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none"
              >
                {STAFF_ROLE_ORDER.map((r) => <option key={r} value={r}>{STAFF_ROLE_LABELS[r]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="staff-default-rate" className="mb-1 block text-xs font-semibold text-[#5C534E]">Diária padrão (opcional)</label>
              <input
                id="staff-default-rate" type="text" inputMode="decimal" value={defaultRateText}
                onChange={(e) => setDefaultRateText(e.target.value)} placeholder="80,00"
                className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
            Membro ativo para escala diária
          </label>
          {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
        </div>

        <div className="mt-5 flex gap-2.5 pb-[env(safe-area-inset-bottom)]">
          <button type="button" onClick={onClose} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
          <button type="submit" disabled={saving} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60">{saving ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  );
}
