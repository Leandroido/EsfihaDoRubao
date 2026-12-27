import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { DailyExpenseListRow } from '@/src/components/DailyExpenseListRow';
import type { DailyExpense, DailyExpenseInput, DailyProfitSummary, ExpenseType } from '@/src/types/expense';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';
import { EXPENSE_ROLE_LABELS } from '@/src/utils/expenseMath';

interface DailyExpensesModalProps {
  open: boolean;
  dateIso: string;
  expenseTypes: ExpenseType[];
  expenses: DailyExpense[];
  loading: boolean;
  error: string | null;
  profitSummary: DailyProfitSummary;
  onAdd: (input: DailyExpenseInput) => Promise<string | null>;
  onEdit: (id: string, patch: Pick<DailyExpenseInput, 'expenseName' | 'expenseRole' | 'amountCents' | 'notes'>) => Promise<string | null>;
  onRemove: (id: string) => void;
  onClose: () => void;
}

/** Modal administrativo para lançar gastos do dia e acompanhar lucro bruto e líquido. */
export function DailyExpensesModal({
  open, dateIso, expenseTypes, expenses, loading, error, profitSummary, onAdd, onEdit, onRemove, onClose,
}: DailyExpensesModalProps) {
  const activeTypes = expenseTypes.filter((item) => item.active);
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSelectType = (typeId: string) => {
    setSelectedTypeId(typeId);
    setFormError(null);
    const chosen = activeTypes.find((item) => item.id === typeId);
    setAmountText(chosen && chosen.defaultAmountCents > 0 ? formatCentsToInput(chosen.defaultAmountCents) : '');
  };

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const chosen = activeTypes.find((item) => item.id === selectedTypeId);
    if (!chosen) { setFormError('Selecione um gasto cadastrado.'); return; }
    const amountCents = parseReaisToCents(amountText);
    if (amountCents === null || amountCents <= 0) { setFormError('Informe um valor válido maior que zero.'); return; }
    setSaving(true);
    setFormError(null);
    const err = await onAdd({
      operationDate: dateIso, expenseTypeId: chosen.id, expenseName: chosen.name,
      expenseRole: chosen.role, amountCents, notes: notes.trim(),
    });
    setSaving(false);
    if (err) { setFormError(err); return; }
    setSelectedTypeId('');
    setAmountText('');
    setNotes('');
  };

  const hasCost = profitSummary.hasCostData;
  const grossTone = hasCost ? (profitSummary.grossProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';
  const netTone = hasCost ? (profitSummary.netProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Gastos do dia ${formatDateBr(dateIso)}`}>
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#F0EEE8] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#1E1916]">Gastos do dia</h2>
            <p className="text-xs text-[#5C534E]">{formatDateBr(dateIso)} · Exclusivo administrador</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <p className="text-[11px] font-semibold text-[#5C534E]">Lucro bruto</p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${grossTone}`}>{hasCost ? formatCents(profitSummary.grossProfitCents) : '—'}</p>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <p className="text-[11px] font-semibold text-[#5C534E]">Gastos</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-[#1E1916] tabular-nums">{formatCents(profitSummary.totalExpensesCents)}</p>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <p className="text-[11px] font-semibold text-[#5C534E]">Lucro líquido</p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${netTone}`}>{hasCost ? formatCents(profitSummary.netProfitCents) : '—'}</p>
            </div>
          </div>

          {!hasCost && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Cadastre os custos dos ingredientes nos produtos para calcular automaticamente o lucro bruto e líquido.
            </p>
          )}

          <form onSubmit={(e) => void handleAdd(e)} className="space-y-2.5 rounded-xl border border-[#E6E2DC] p-3">
            <div className="grid gap-2.5 sm:grid-cols-[1fr_120px]">
              <select aria-label="Selecionar gasto" value={selectedTypeId} onChange={(e) => handleSelectType(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-medium text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none">
                <option value="">Selecione um gasto...</option>
                {activeTypes.map((item) => (
                  <option key={item.id} value={item.id}>{item.name} ({EXPENSE_ROLE_LABELS[item.role]})</option>
                ))}
              </select>
              <input aria-label="Valor do gasto" type="text" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} placeholder="Valor (R$)" className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-xs text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none" />
            </div>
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

          {(formError || error) && (
            <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{formError ?? error}</p>
          )}

          {loading ? (
            <p className="py-4 text-center text-xs text-[#5C534E]">Carregando lançamentos...</p>
          ) : expenses.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#5C534E]">Nenhum gasto lançado neste dia.</p>
          ) : (
            <ul className="divide-y divide-[#F0EEE8] rounded-xl border border-[#E6E2DC]">
              {expenses.map((entry) => (
                <DailyExpenseListRow key={entry.id} entry={entry} onEdit={onEdit} onRemove={onRemove} onError={setFormError} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
