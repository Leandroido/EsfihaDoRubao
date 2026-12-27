import { useState } from 'react';
import { X } from 'lucide-react';
import { DailyExpenseAddForm } from '@/src/components/DailyExpenseAddForm';
import { DailyExpenseListRow } from '@/src/components/DailyExpenseListRow';
import type { DailyExpense, DailyExpenseInput, DailyProfitSummary, ExpenseType } from '@/src/types/expense';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';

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
  onCopyPrevious?: () => Promise<{ copiedCount: number; sourceDate?: string; error?: string }>;
  onClose: () => void;
}

/** Modal administrativo para lançar gastos do dia e acompanhar lucro bruto e líquido. */
export function DailyExpensesModal({
  open, dateIso, expenseTypes, expenses, loading, error, profitSummary, onAdd, onEdit, onRemove, onCopyPrevious, onClose,
}: DailyExpensesModalProps) {
  const activeTypes = expenseTypes.filter((item) => item.active);
  const [formError, setFormError] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

  if (!open) return null;

  const handleCopyPrevious = async () => {
    if (!onCopyPrevious) return;
    setCopying(true); setFormError(null); setCopyNotice(null);
    const res = await onCopyPrevious();
    setCopying(false);
    if (res.error) { setFormError(res.error); return; }
    if (!res.sourceDate) { setCopyNotice('Nenhum dia anterior com gastos encontrado.'); return; }
    setCopyNotice(
      res.copiedCount > 0
        ? `${res.copiedCount} gasto(s) copiado(s) de ${formatDateBr(res.sourceDate)}.`
        : `Todos os gastos de ${formatDateBr(res.sourceDate)} já estão lançados hoje.`,
    );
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

          <DailyExpenseAddForm
            dateIso={dateIso} activeTypes={activeTypes} existingExpenses={expenses}
            onAdd={onAdd} onCopyPrevious={onCopyPrevious ? () => void handleCopyPrevious() : undefined}
            copying={copying} onError={setFormError}
          />

          {copyNotice && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">{copyNotice}</p>
          )}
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
