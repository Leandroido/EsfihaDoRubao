import { useEffect, useMemo, useState } from 'react';
import { subscribeDailyMotoboysByDate } from '@/src/services/dailyStaffOps';
import type { DailyStaffEntry } from '@/src/types/staff';

/**
 * Assina os motoboys já escalados na equipe do dia (acessível a todos os usuários autorizados).
 * Retorna apenas os ativos (`active !== false`) para novos despachos e `allMotoboys` para relatórios e rotas já despachadas.
 */
export function useDailyMotoboys(ownerId: string | undefined, operationDate: string) {
  const [allMotoboys, setAllMotoboys] = useState<DailyStaffEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !operationDate) {
      setAllMotoboys([]);
      setError(null);
      return;
    }
    setError(null);
    return subscribeDailyMotoboysByDate(
      operationDate,
      (items) => setAllMotoboys(items),
      () => setError('Erro ao carregar motoboys do dia.'),
    );
  }, [ownerId, operationDate]);

  const motoboys = useMemo(() => allMotoboys.filter((item) => item.active !== false), [allMotoboys]);

  return { motoboys, allMotoboys, error };
}
