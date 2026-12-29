import { useEffect, useMemo, useState } from 'react';
import type { DeliveryZone } from '@/src/types/catalog';
import { filterActivePendingZoneIds, loadPendingFeeZoneIds, savePendingFeeZoneIds } from '@/src/utils/zoneLookup';

/** Gerencia IDs de bairros pré-cadastrados aguardando taxa, limpando automaticamente os que já receberam taxa. */
export function usePendingZoneFees(zones: readonly DeliveryZone[]) {
  const [storedIds, setStoredIds] = useState<string[]>(() => loadPendingFeeZoneIds());
  const pendingFeeZoneIds = useMemo(() => filterActivePendingZoneIds(storedIds, zones), [storedIds, zones]);

  useEffect(() => {
    if (zones.length === 0 || pendingFeeZoneIds.length === storedIds.length) return;
    setStoredIds(pendingFeeZoneIds);
    savePendingFeeZoneIds(pendingFeeZoneIds);
  }, [zones.length, pendingFeeZoneIds, storedIds.length]);

  const togglePendingZoneFee = (zoneId: string, add: boolean) => {
    setStoredIds((prev) => {
      if (add ? prev.includes(zoneId) : !prev.includes(zoneId)) return prev;
      const next = add ? [...prev, zoneId] : prev.filter((id) => id !== zoneId);
      savePendingFeeZoneIds(next);
      return next;
    });
  };

  return { pendingFeeZoneIds, togglePendingZoneFee };
}
