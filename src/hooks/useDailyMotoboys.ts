import { useEffect, useState } from 'react';
import { subscribeDailyMotoboysByDate } from '@/src/services/dailyExpenseOps';
import type { DailyExpense } from '@/src/types/expense';

/**
 * Assina os motoboys já cadastrados nos gastos do dia (acessível a todos os usuários autorizados)
 * para atribuição nos pedidos de entrega.
 */
export function useDailyMotoboys(ownerId: string | undefined, operationDate: string) {
  const [motoboys, setMotoboys] = useState<DailyExpense[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !operationDate) {
      setMotoboys([]);
      setError(null);
      return;
    }
    setError(null);
    return subscribeDailyMotoboysByDate(
      operationDate,
      (items) => setMotoboys(items),
      () => setError('Erro ao carregar motoboys do dia.'),
    );
  }, [ownerId, operationDate]);

  return { motoboys, error };
}
