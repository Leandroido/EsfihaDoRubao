import { useEffect, useMemo, useState } from 'react';
import { fetchDailyStaffByRange } from '@/src/services/dailyStaffService';
import type { DailyStaffEntry } from '@/src/types/staff';
import { calculateDailyStaffTotalCents, groupStaffCostByDate } from '@/src/utils/staffMath';

/** Carrega o custo com equipe do período aplicado no relatório de vendas com tratamento explícito de erro. */
export function useReportStaff(
  ownerId: string | undefined,
  startDate: string,
  endDate: string,
  enabled: boolean,
) {
  const [entries, setEntries] = useState<DailyStaffEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId || !enabled || !startDate || !endDate || startDate > endDate) {
      setEntries([]);
      setError(null);
      return;
    }
    let active = true;
    setError(null);
    fetchDailyStaffByRange(startDate, endDate)
      .then((items) => {
        if (!active) return;
        setEntries(items);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setEntries([]);
        setError('Não foi possível carregar o custo com equipe do período. O lucro líquido foi ocultado para evitar valores incorretos.');
      });
    return () => { active = false; };
  }, [ownerId, startDate, endDate, enabled]);

  const totalStaffCostCents = useMemo(
    () => (enabled && !error ? calculateDailyStaffTotalCents(entries) : undefined),
    [entries, enabled, error],
  );
  const staffCostByDate = useMemo(
    () => (enabled && !error ? groupStaffCostByDate(entries) : undefined),
    [entries, enabled, error],
  );

  return { entries, totalStaffCostCents, staffCostByDate, error };
}
