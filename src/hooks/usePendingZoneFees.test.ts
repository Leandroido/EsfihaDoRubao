import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import { savePendingFeeZoneIds } from '@/src/utils/zoneLookup';
import { usePendingZoneFees } from './usePendingZoneFees';

describe('usePendingZoneFees', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('mantém zonas pendentes até receberem taxa e remove automaticamente quando precificadas', () => {
    savePendingFeeZoneIds(['z1', 'z2']);
    const initialZones: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Novo A', feeCents: 0, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z2', neighborhood: 'Novo B', feeCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    const { result, rerender } = renderHook(
      ({ zones }: { zones: DeliveryZone[] }) => usePendingZoneFees(zones),
      { initialProps: { zones: [] as DeliveryZone[] } },
    );
    expect(result.current.pendingFeeZoneIds).toEqual(['z1', 'z2']);

    rerender({ zones: initialZones });
    expect(result.current.pendingFeeZoneIds).toEqual(['z1']);

    act(() => {
      result.current.togglePendingZoneFee('z1', false);
    });
    expect(result.current.pendingFeeZoneIds).toEqual([]);

    act(() => {
      result.current.togglePendingZoneFee('z3', true);
    });
    expect(result.current.pendingFeeZoneIds).toEqual(['z3']);
  });
});
