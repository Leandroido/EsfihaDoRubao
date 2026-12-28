import { useEffect, useMemo, useState } from 'react';
import { fetchLatestDailyExpensesBefore } from '@/src/services/dailyExpenseOps';
import {
  createDailyExpense, deleteDailyExpense, subscribeDailyExpensesByDate, updateDailyExpense,
} from '@/src/services/dailyExpenseService';
import type { DailyExpense, DailyExpenseInput, ExpenseType } from '@/src/types/expense';
import { calculateDailyExpensesTotalCents, validateDailyExpenseInput } from '@/src/utils/expenseMath';

/** Gerencia os lançamentos administrativos de gastos de um dia específico em tempo real. */
export function useDailyExpenses(ownerId: string | undefined, operationDate: string, enabled: boolean) {
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !enabled || !operationDate) {
      setExpenses([]); setLoading(false); setError(null);
      return;
    }
    setLoading(true); setError(null);
    return subscribeDailyExpensesByDate(
      operationDate,
      (items) => { setExpenses(items); setLoading(false); },
      () => { setError('Erro ao carregar gastos do dia.'); setLoading(false); },
    );
  }, [ownerId, operationDate, enabled]);

  const totalCents = useMemo(() => calculateDailyExpensesTotalCents(expenses), [expenses]);

  const addExpense = async (input: DailyExpenseInput): Promise<string | null> => {
    if (!ownerId || !enabled) return 'Acesso restrito a administradores.';
    const err = validateDailyExpenseInput(input);
    if (err) return err;
    try { await createDailyExpense(ownerId, input); return null; }
    catch { return 'Erro ao lançar gasto do dia.'; }
  };

  const editExpense = async (
    id: string,
    patch: Pick<DailyExpenseInput, 'expenseName' | 'expenseRole' | 'amountCents' | 'notes'>,
  ): Promise<string | null> => {
    if (!ownerId || !enabled) return 'Acesso restrito a administradores.';
    if (!Number.isInteger(patch.amountCents) || patch.amountCents < 0) return 'Informe um valor válido (zero ou maior).';
    try { await updateDailyExpense(id, patch); return null; }
    catch { return 'Erro ao atualizar gasto do dia.'; }
  };

  const removeExpense = async (id: string) => {
    try { await deleteDailyExpense(id); }
    catch { setError('Erro ao remover gasto do dia.'); }
  };

  const copyFromPreviousDay = async (
    activeTypes: readonly ExpenseType[],
  ): Promise<{ copiedCount: number; sourceDate?: string; error?: string }> => {
    if (!ownerId || !enabled) return { copiedCount: 0, error: 'Acesso restrito a administradores.' };
    try {
      const latest = await fetchLatestDailyExpensesBefore(operationDate);
      if (!latest || latest.entries.length === 0) return { copiedCount: 0 };
      const existingTypeIds = new Set(expenses.map((item) => item.expenseTypeId));
      const activeById = new Map(activeTypes.filter((t) => t.active).map((t) => [t.id, t]));
      const toCopy = latest.entries.filter((e) => !existingTypeIds.has(e.expenseTypeId) && activeById.has(e.expenseTypeId));
      for (const entry of toCopy) {
        const type = activeById.get(entry.expenseTypeId)!;
        await createDailyExpense(ownerId, {
          operationDate, expenseTypeId: type.id, expenseName: type.name,
          expenseRole: type.role,
          amountCents: type.role === 'motoboy' ? 0 : entry.amountCents,
          notes: entry.notes,
        });
      }
      return { copiedCount: toCopy.length, sourceDate: latest.dateIso };
    } catch { return { copiedCount: 0, error: 'Erro ao copiar gastos do último dia.' }; }
  };

  return {
    expenses, totalCents, loading, error,
    addExpense, editExpense, removeExpense, copyFromPreviousDay,
  };
}
