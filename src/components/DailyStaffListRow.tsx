import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DailyStaffEntry, DailyStaffInput } from '@/src/types/staff';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { STAFF_ROLE_LABELS } from '@/src/utils/staffMath';

interface DailyStaffListRowProps {
  entry: DailyStaffEntry;
  onEdit: (id: string, patch: Pick<DailyStaffInput, 'staffName' | 'staffRole' | 'dailyRateCents' | 'notes'>) => Promise<string | null>;
  onRemove: (id: string) => void;
  onError: (message: string | null) => void;
}

/** Linha de lançamento da equipe do dia com edição inline de diária e remoção. */
export function DailyStaffListRow({ entry, onEdit, onRemove, onError }: DailyStaffListRowProps) {
  const [editing, setEditing] = useState(false);
  const [editingRate, setEditingRate] = useState('');

  const handleSave = async () => {
    const parsed = editingRate.trim() === '' ? 0 : parseReaisToCents(editingRate);
    if (parsed === null || parsed < 0) {
      onError('Informe uma diária válida (zero ou maior).');
      return;
    }
    const err = await onEdit(entry.id, {
      staffName: entry.staffName,
      staffRole: entry.staffRole,
      dailyRateCents: parsed,
      notes: entry.notes,
    });
    if (err) {
      onError(err);
      return;
    }
    onError(null);
    setEditing(false);
  };

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-[#1E1916]">{entry.staffName}</p>
        <p className="text-[11px] text-[#5C534E]">
          {STAFF_ROLE_LABELS[entry.staffRole]}{entry.notes ? ` · ${entry.notes}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        {editing ? (
          <>
            <input
              aria-label={`Nova diária para ${entry.staffName}`}
              type="text"
              inputMode="decimal"
              value={editingRate}
              onChange={(e) => setEditingRate(e.target.value)}
              className="min-h-[34px] w-20 rounded-lg border border-[#B73116] px-2 font-mono text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleSave()}
              className="min-h-[34px] rounded-lg bg-[#1E1916] px-2.5 text-[11px] font-semibold text-white"
            >
              OK
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => { setEditing(true); setEditingRate(formatCentsToInput(entry.dailyRateCents)); }}
            className="min-h-[34px] rounded-lg border border-[#E6E2DC] px-2.5 font-mono text-xs font-bold text-[#1E1916] hover:bg-[#FAF9F6] tabular-nums"
            title="Clique para editar a diária"
          >
            {formatCents(entry.dailyRateCents)}
          </button>
        )}
        <button
          type="button"
          aria-label={`Remover ${entry.staffName} da escala`}
          onClick={() => onRemove(entry.id)}
          className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#E6E2DC] text-[#962610] hover:bg-[#FDF2EE]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}
