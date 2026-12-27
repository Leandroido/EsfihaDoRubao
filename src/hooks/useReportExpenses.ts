import { useEffect, useMemo, useState } from 'react';
import { fetchDailyExpensesByRange } from '@/src/services/dailyExpenseService';
import type { DailyExpense } from '@/src/types/expense';
import { calculateDailyExpensesTotalCents, groupExpensesTotalByDate } from '@/src/utils/expenseMath';

/** Carrega gastos administrativos do período aplicado no relatório de vendas com tratamento explícito de erro. */
export function useReportExpenses(
  ownerId: string | undefined,
  startDate: string,
  endDate: string,
  enabled: boolean,
) {
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !enabled || !startDate || !endDate || startDate > endDate) {
      setExpenses([]);
      setError(null);
      return;
    }
    let active = true;
    setError(null);
    fetchDailyExpensesByRange(startDate, endDate)
      .then((items) => {
        if (!active) return;
        setExpenses(items);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setExpenses([]);
        setError('Não foi possível carregar os gastos do período. O lucro líquido foi ocultado para evitar valores incorretos.');
      });
    return () => { active = false; };
  }, [ownerId, startDate, endDate, enabled]);

  const totalExpensesCents = useMemo(
    () => (enabled && !error ? calculateDailyExpensesTotalCents(expenses) : undefined),
    [expenses, enabled, error],
  );
  const expensesByDate = useMemo(
    () => (enabled && !error ? groupExpensesTotalByDate(expenses) : undefined),
    [expenses, enabled, error],
  );

  return { expenses, totalExpensesCents, expensesByDate, error };
}
