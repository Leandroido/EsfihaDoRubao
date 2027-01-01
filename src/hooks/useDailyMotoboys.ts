import { useEffect, useState } from 'react';
import { subscribeDailyMotoboysByDate } from '@/src/services/dailyStaffOps';
import type { DailyStaffEntry } from '@/src/types/staff';

/**
 * Assina os motoboys já escalados na equipe do dia (acessível a todos os usuários autorizados)
 * para atribuição nos pedidos de entrega.
 */
export function useDailyMotoboys(ownerId: string | undefined, operationDate: string) {
  const [motoboys, setMotoboys] = useState<DailyStaffEntry[]>([]);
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
