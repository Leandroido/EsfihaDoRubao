import { useState, type FormEvent } from 'react';
import { AlertTriangle, Copy } from 'lucide-react';
import type { DailyExpense, DailyExpenseInput, ExpenseType } from '@/src/types/expense';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { EXPENSE_ROLE_LABELS } from '@/src/utils/expenseMath';

interface DailyExpenseAddFormProps {
  dateIso: string;
  activeTypes: ExpenseType[];
  existingExpenses: DailyExpense[];
  onAdd: (input: DailyExpenseInput) => Promise<string | null>;
  onCopyPrevious?: () => void;
  copying?: boolean;
  onError: (msg: string | null) => void;
}

/** Formulário de lançamento de gasto diário com alerta de duplicidade e atalho de cópia do último dia. */
export function DailyExpenseAddForm({
  dateIso, activeTypes, existingExpenses, onAdd, onCopyPrevious, copying = false, onError,
}: DailyExpenseAddFormProps) {
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedExpense = activeTypes.find((item) => item.id === selectedTypeId);
  const duplicateEntry = selectedTypeId
    ? existingExpenses.find((entry) => entry.expenseTypeId === selectedTypeId)
    : undefined;

  const handleSelectType = (typeId: string) => {
    setSelectedTypeId(typeId);
    onError(null);
    const chosen = activeTypes.find((item) => item.id === typeId);
    setAmountText(chosen && chosen.defaultAmountCents > 0 ? formatCentsToInput(chosen.defaultAmountCents) : '0,00');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedExpense) { onError('Selecione um gasto cadastrado.'); return; }
    const amountCents = amountText.trim() === '' ? 0 : parseReaisToCents(amountText);
    if (amountCents === null || amountCents < 0) { onError('Informe um valor válido (zero ou maior).'); return; }
    setSaving(true);
    onError(null);
    const err = await onAdd({
      operationDate: dateIso, expenseTypeId: selectedExpense.id, expenseName: selectedExpense.name,
      expenseRole: selectedExpense.role, amountCents, notes: notes.trim(),
    });
    setSaving(false);
    if (err) { onError(err); return; }
    setSelectedTypeId(''); setAmountText(''); setNotes('');
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2.5 rounded-xl border border-[#E6E2DC] p-3">
      {onCopyPrevious && activeTypes.length > 0 && (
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
        <select aria-label="Selecionar gasto" value={selectedTypeId} onChange={(e) => handleSelectType(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-medium text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none">
          <option value="">Selecione um gasto...</option>
          {activeTypes.map((item) => (
            <option key={item.id} value={item.id}>{item.name} ({EXPENSE_ROLE_LABELS[item.role]})</option>
          ))}
        </select>
        <input aria-label="Valor do gasto" type="text" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} placeholder="Valor (R$ 0,00)" className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-xs text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none" />
      </div>

      {duplicateEntry && (
        <p role="status" className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Atenção: já existe um lançamento de {duplicateEntry.expenseName} neste dia.
        </p>
      )}

      <div className="flex gap-2">
        <input aria-label="Observação do gasto" type="text" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observação (opcional)" className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        <button type="submit" disabled={saving || activeTypes.length === 0} className="min-h-[40px] shrink-0 rounded-xl bg-[#B73116] px-3.5 text-xs font-bold text-white hover:bg-[#962610] disabled:opacity-50">
          {saving ? 'Salvando...' : 'Lançar'}
        </button>
      </div>
      {activeTypes.length === 0 && (
        <p className="text-[11px] text-[#5C534E]">Cadastre gastos ativos em <strong>Cadastros &gt; Gastos</strong> para lançá-los aqui.</p>
      )}
    </form>
  );
}
