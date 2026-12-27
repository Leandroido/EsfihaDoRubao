import { useEffect, useState } from 'react';
import {
  createExpenseType, deleteExpenseType, subscribeExpenseTypes, toggleExpenseTypeActive, updateExpenseType,
} from '@/src/services/expenseTypeService';
import type { ExpenseType, ExpenseTypeInput } from '@/src/types/expense';
import { validateExpenseTypeInput } from '@/src/utils/expenseMath';

/** Gerencia o cadastro administrativo de tipos/beneficiários de gastos em tempo real. */
export function useExpenseTypes(ownerId: string | undefined, enabled: boolean) {
  const [expenseTypes, setExpenseTypes] = useState<ExpenseType[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !enabled) {
      setExpenseTypes([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribeExpenseTypes(
      (items) => { setExpenseTypes(items); setLoading(false); },
      () => { setError('Erro ao carregar gastos cadastrados.'); setLoading(false); },
    );
  }, [ownerId, enabled]);

  const saveExpenseType = async (input: ExpenseTypeInput, editingId?: string): Promise<string | null> => {
    if (!ownerId || !enabled) return 'Acesso restrito a administradores.';
    const err = validateExpenseTypeInput(input);
    if (err) return err;
    try {
      if (editingId) await updateExpenseType(editingId, input);
      else await createExpenseType(ownerId, input);
      return null;
    } catch { return 'Erro ao salvar gasto. Tente novamente.'; }
  };

  const setExpenseTypeActive = async (id: string, active: boolean) => {
    try { await toggleExpenseTypeActive(id, active); }
    catch { setError('Erro ao atualizar status do gasto.'); }
  };

  const removeExpenseType = async (id: string) => {
    try { await deleteExpenseType(id); }
    catch { setError('Erro ao excluir gasto.'); }
  };

  return { expenseTypes, loading, error, saveExpenseType, setExpenseTypeActive, removeExpenseType };
}
