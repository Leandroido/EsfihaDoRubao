import { useEffect, useMemo, useState } from 'react';
import { fetchDailyExpensesByRange } from '@/src/services/dailyExpenseService';
import type { DailyExpense } from '@/src/types/expense';
import { calculateDailyExpensesTotalCents, groupExpensesTotalByDate } from '@/src/utils/expenseMath';

/** Carrega gastos administrativos do período aplicado no relatório de vendas. */
export function useReportExpenses(
  ownerId: string | undefined,
  startDate: string,
  endDate: string,
  enabled: boolean,
) {
  const [expenses, setExpenses] = useState<DailyExpense[]>([]);

  useEffect(() => {
    if (!ownerId || !enabled || !startDate || !endDate || startDate > endDate) {
      setExpenses([]);
      return;
    }
    let active = true;
    fetchDailyExpensesByRange(startDate, endDate)
      .then((items) => { if (active) setExpenses(items); })
      .catch(() => { if (active) setExpenses([]); });
    return () => { active = false; };
  }, [ownerId, startDate, endDate, enabled]);

  const totalExpensesCents = useMemo(
    () => (enabled ? calculateDailyExpensesTotalCents(expenses) : undefined),
    [expenses, enabled],
  );
  const expensesByDate = useMemo(
    () => (enabled ? groupExpensesTotalByDate(expenses) : undefined),
    [expenses, enabled],
  );

  return { expenses, totalExpensesCents, expensesByDate };
}
