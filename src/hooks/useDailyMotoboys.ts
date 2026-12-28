import { useEffect, useState } from 'react';
import {
  adjustMotoboyExpenseById,
  incrementMotoboyExpenseById,
  subscribeDailyMotoboysByDate,
} from '@/src/services/dailyExpenseOps';
import type { DailyExpense } from '@/src/types/expense';

/**
 * Assina os motoboys já cadastrados nos gastos do dia (acessível a todos os usuários autorizados)
 * e expõe incremento atômico da taxa de entrega (e ajuste com sinal para admin).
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

  const incrementMotoboyFee = async (entryId: string, deliveryFeeCents: number): Promise<string | null> => {
    if (!ownerId || deliveryFeeCents <= 0) return null;
    try {
      await incrementMotoboyExpenseById(entryId, deliveryFeeCents);
      return null;
    } catch {
      return 'Pedido atualizado, mas não foi possível somar a taxa ao gasto do motoboy.';
    }
  };

  const adjustMotoboyFee = async (entryId: string, deltaCents: number): Promise<string | null> => {
    if (!ownerId || Math.trunc(deltaCents) === 0) return null;
    try {
      await adjustMotoboyExpenseById(entryId, deltaCents);
      return null;
    } catch {
      return 'Motoboy atualizado, mas não foi possível ajustar a taxa nos gastos do dia.';
    }
  };

  return { motoboys, error, incrementMotoboyFee, adjustMotoboyFee };
}
