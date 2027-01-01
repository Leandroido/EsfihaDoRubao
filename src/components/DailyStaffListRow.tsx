import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { DailyStaffEntry, DailyStaffInput } from '@/src/types/staff';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { STAFF_ROLE_LABELS } from '@/src/utils/staffMath';

interface DailyStaffListRowProps {
  entry: DailyStaffEntry;
  onEdit: (id: string, patch: Pick<DailyStaffInput, 'staffName' | 'staffRole' | 'dailyRateCents' | 'notes'> & { active?: boolean }) => Promise<string | null>;
  onToggleActive?: (id: string, active: boolean) => Promise<string | null>;
  onRemove: (id: string) => void;
  onError: (message: string | null) => void;
}

/** Linha de lançamento da equipe do dia com status Ativo/Inativo, edição inline de diária/observação e remoção. */
export function DailyStaffListRow({ entry, onEdit, onToggleActive, onRemove, onError }: DailyStaffListRowProps) {
  const [editing, setEditing] = useState(false);
  const [editingRate, setEditingRate] = useState('');
  const [editingNotes, setEditingNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const isActive = entry.active !== false;

  const openEdit = () => {
    setEditingRate(formatCentsToInput(entry.dailyRateCents));
    setEditingNotes(entry.notes);
    setEditing(true);
    onError(null);
  };

  const handleToggleActive = async () => {
    const nextActive = !isActive;
    setToggling(true);
    onError(null);
    const err = onToggleActive
      ? await onToggleActive(entry.id, nextActive)
      : await onEdit(entry.id, {
          staffName: entry.staffName,
          staffRole: entry.staffRole,
          dailyRateCents: entry.dailyRateCents,
          notes: entry.notes,
          active: nextActive,
        });
    setToggling(false);
    if (err) { onError(err); return; }
    if (!nextActive) {
      setEditingRate(formatCentsToInput(entry.dailyRateCents));
      setEditingNotes(entry.notes);
      setEditing(true);
      return;
    }
    setEditing(false);
  };

  const handleSave = async () => {
    const parsed = editingRate.trim() === '' ? 0 : parseReaisToCents(editingRate);
    if (parsed === null || parsed < 0) {
      onError('Informe uma diária válida (zero ou maior).');
      return;
    }
    setSaving(true);
    const err = await onEdit(entry.id, {
      staffName: entry.staffName,
      staffRole: entry.staffRole,
      dailyRateCents: parsed,
      notes: editingNotes.trim(),
    });
    setSaving(false);
    if (err) { onError(err); return; }
    onError(null);
    setEditing(false);
  };

  return (
    <li className={`space-y-2 px-3 py-2.5 ${isActive ? '' : 'bg-amber-50/70'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-xs font-semibold text-[#1E1916]">{entry.staffName}</p>
            <span className={isActive
              ? 'rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800'
              : 'rounded-md bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-950'}
            >
              {isActive ? 'Ativo' : 'Inativo'}
            </span>
          </div>
          <p className="text-[11px] text-[#5C534E]">
            {STAFF_ROLE_LABELS[entry.staffRole]}{entry.notes ? ` · ${entry.notes}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button" onClick={openEdit}
            className="min-h-[34px] rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs font-bold text-[#1E1916] hover:bg-[#FAF9F6] tabular-nums"
            title="Clique para editar a diária"
          >
            {formatCents(entry.dailyRateCents)}
          </button>
          <button
            type="button" disabled={toggling} onClick={() => void handleToggleActive()}
            aria-label={isActive ? `Inativar ${entry.staffName} no turno` : `Reativar ${entry.staffName} no turno`}
            className={isActive
              ? 'min-h-[34px] rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50'
              : 'min-h-[34px] rounded-lg bg-emerald-700 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-800 disabled:opacity-50'}
          >
            {toggling ? '...' : isActive ? 'Inativar' : 'Reativar'}
          </button>
          <button
            type="button" onClick={openEdit} aria-label={`Editar diária e observação de ${entry.staffName}`}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#5C534E] hover:bg-[#FAF9F6] hover:text-[#1E1916]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button" aria-label={`Remover ${entry.staffName} da escala`} onClick={() => onRemove(entry.id)}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#962610] hover:bg-[#FDF2EE]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {editing && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] p-2">
          <input
            aria-label={`Nova diária para ${entry.staffName}`} type="text" inputMode="decimal"
            value={editingRate} onChange={(e) => setEditingRate(e.target.value)} placeholder="Diária (R$)"
            className="min-h-[34px] w-24 rounded-lg border border-[#B73116] bg-white px-2 font-mono text-xs focus:outline-none"
          />
          <input
            aria-label={`Observação para ${entry.staffName}`} type="text" maxLength={200}
            value={editingNotes} onChange={(e) => setEditingNotes(e.target.value)} placeholder="Observação (ex.: saiu mais cedo)"
            className="min-h-[34px] min-w-[140px] flex-1 rounded-lg border border-[#E6E2DC] bg-white px-2.5 text-xs focus:border-[#B73116] focus:outline-none"
          />
          <button
            type="button" disabled={saving} onClick={() => void handleSave()}
            className="min-h-[34px] rounded-lg bg-[#1E1916] px-2.5 text-[11px] font-semibold text-white hover:bg-black disabled:opacity-50"
          >
            {saving ? '...' : 'OK'}
          </button>
          <button
            type="button" disabled={saving} onClick={() => setEditing(false)}
            className="min-h-[34px] rounded-lg border border-[#E6E2DC] bg-white px-2 text-[11px] font-medium text-[#5C534E] hover:bg-[#F5F5F4]"
          >
            Cancelar
          </button>
        </div>
      )}
    </li>
  );
}
