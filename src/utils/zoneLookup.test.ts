import { beforeEach, describe, expect, it } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import {
  findZoneByNeighborhood,
  loadPendingFeeZoneIds,
  normalizeZoneName,
  savePendingFeeZoneIds,
} from './zoneLookup';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Jardim América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'z2', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('zoneLookup', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('normaliza nome removendo acentos e espaços duplicados', () => {
    expect(normalizeZoneName('  Jardim   América ')).toBe('jardim america');
  });

  it('encontra bairro ignorando acentos e caixa', () => {
    expect(findZoneByNeighborhood(ZONES, 'jardim america')?.id).toBe('z1');
    expect(findZoneByNeighborhood(ZONES, 'CENTRO')?.id).toBe('z2');
    expect(findZoneByNeighborhood(ZONES, 'Vila Nova')).toBeUndefined();
  });

  it('persiste e deduplica IDs de bairros pendentes de taxa', () => {
    expect(loadPendingFeeZoneIds()).toEqual([]);
    savePendingFeeZoneIds(['z3', 'z3', 'z4']);
    expect(loadPendingFeeZoneIds()).toEqual(['z3', 'z4']);
  });
});
