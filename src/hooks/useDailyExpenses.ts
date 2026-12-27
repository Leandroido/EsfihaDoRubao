import { useEffect, useMemo, useState } from 'react';
import {
  createDailyExpense, deleteDailyExpense, subscribeDailyExpensesByDate, updateDailyExpense,
} from '@/src/services/dailyExpenseService';
import type { DailyExpense, DailyExpenseInput } from '@/src/types/expense';
import { calculateDailyExpensesTotalCents, validateDailyExpenseInput } from '@/src/utils/expenseMath';

/** Gerencia os lançamentos administrativos de gastos de um dia específico em tempo real. */
export function useDailyExpenses(ownerId: string | undefined, operationDate: string, enabled: boolean) {
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !enabled || !operationDate) {
      setExpenses([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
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
    if (!Number.isInteger(patch.amountCents) || patch.amountCents <= 0) return 'Informe um valor maior que zero.';
    try { await updateDailyExpense(id, patch); return null; }
    catch { return 'Erro ao atualizar gasto do dia.'; }
  };

  const removeExpense = async (id: string) => {
    try { await deleteDailyExpense(id); }
    catch { setError('Erro ao remover gasto do dia.'); }
  };

  return { expenses, totalCents, loading, error, addExpense, editExpense, removeExpense };
}
