import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DailyExpense, DailyExpenseInput } from '@/src/types/expense';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { EXPENSE_ROLE_LABELS } from '@/src/utils/expenseMath';

interface DailyExpenseListRowProps {
  entry: DailyExpense;
  onEdit: (id: string, patch: Pick<DailyExpenseInput, 'expenseName' | 'expenseRole' | 'amountCents' | 'notes'>) => Promise<string | null>;
  onRemove: (id: string) => void;
  onError: (message: string | null) => void;
}

/** Linha de lançamento de gasto do dia com edição inline de valor e remoção. */
export function DailyExpenseListRow({ entry, onEdit, onRemove, onError }: DailyExpenseListRowProps) {
  const [editing, setEditing] = useState(false);
  const [editingAmount, setEditingAmount] = useState('');

  const handleSave = async () => {
    const parsed = editingAmount.trim() === '' ? 0 : parseReaisToCents(editingAmount);
    if (parsed === null || parsed < 0) {
      onError('Informe um valor válido (zero ou maior).');
      return;
    }
    const err = await onEdit(entry.id, {
      expenseName: entry.expenseName,
      expenseRole: entry.expenseRole,
      amountCents: parsed,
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
        <p className="truncate text-xs font-semibold text-[#1E1916]">{entry.expenseName}</p>
        <p className="text-[11px] text-[#5C534E]">
          {EXPENSE_ROLE_LABELS[entry.expenseRole]}{entry.notes ? ` · ${entry.notes}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        {editing ? (
          <>
            <input
              aria-label={`Novo valor para ${entry.expenseName}`}
              type="text"
              inputMode="decimal"
              value={editingAmount}
              onChange={(e) => setEditingAmount(e.target.value)}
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
            onClick={() => { setEditing(true); setEditingAmount(formatCentsToInput(entry.amountCents)); }}
            className="min-h-[34px] rounded-lg border border-[#E6E2DC] px-2.5 font-mono text-xs font-bold text-[#1E1916] hover:bg-[#FAF9F6] tabular-nums"
            title="Clique para editar o valor"
          >
            {formatCents(entry.amountCents)}
          </button>
        )}
        <button
          type="button"
          aria-label={`Remover lançamento ${entry.expenseName}`}
          onClick={() => onRemove(entry.id)}
          className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#E6E2DC] text-[#962610] hover:bg-[#FDF2EE]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </li>
  );
}
