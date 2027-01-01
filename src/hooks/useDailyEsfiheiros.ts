import { useEffect, useMemo, useState } from 'react';
import { subscribeDailyEsfiheirosByDate } from '@/src/services/dailyStaffOps';
import type { DailyStaffEntry } from '@/src/types/staff';
import { countActiveEsfiheiros } from '@/src/utils/prepTimeMath';

/** Assina os esfiheiros escalados no turno para cálculo automático da capacidade da bancada. */
export function useDailyEsfiheiros(ownerId: string | undefined, operationDate: string, enabled = true) {
  const [esfiheiros, setEsfiheiros] = useState<DailyStaffEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !operationDate || !enabled) {
      setEsfiheiros([]);
      setError(null);
      return;
    }
    setError(null);
    return subscribeDailyEsfiheirosByDate(
      operationDate,
      (items) => setEsfiheiros(items),
      () => setError('Erro ao carregar esfiheiros do dia.'),
    );
  }, [ownerId, operationDate, enabled]);

  const activeCount = useMemo(() => countActiveEsfiheiros(esfiheiros), [esfiheiros]);

  return { esfiheiros, activeCount, error };
}
