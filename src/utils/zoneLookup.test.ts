import { beforeEach, describe, expect, it } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import {
  canonicalizeZoneName,
  filterActivePendingZoneIds,
  findZoneByNeighborhood,
  loadPendingFeeZoneIds,
  normalizeZoneName,
  savePendingFeeZoneIds,
} from './zoneLookup';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Jardim América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'z2', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'z3', neighborhood: 'Estrela D’Alva', feeCents: 900, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('zoneLookup', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('normaliza nome removendo acentos e espaços duplicados', () => {
    expect(normalizeZoneName('  Jardim   América ')).toBe('jardim america');
    expect(canonicalizeZoneName('Jd. América — R$ 8,00')).toBe('jardim america');
    expect(canonicalizeZoneName('Bairro Centro, Caraguatatuba')).toBe('centro');
  });

  it('encontra bairro ignorando acentos, abreviações, sufixos do seletor e prioriza zona ativa com taxa', () => {
    expect(findZoneByNeighborhood(ZONES, 'jardim america')?.id).toBe('z1');
    expect(findZoneByNeighborhood(ZONES, 'Jd. América')?.id).toBe('z1');
    expect(findZoneByNeighborhood(ZONES, 'CENTRO — R$ 5,00')?.id).toBe('z2');
    expect(findZoneByNeighborhood(ZONES, 'Bairro Centro - SP')?.id).toBe('z2');
    expect(findZoneByNeighborhood(ZONES, 'Estrela Dalva')?.id).toBe('z3');
    expect(findZoneByNeighborhood(ZONES, 'Vila Nova')).toBeUndefined();

    const withZeroDuplicate: DeliveryZone[] = [
      { id: 'z-dup', neighborhood: 'Centro', feeCents: 0, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      ...ZONES,
    ];
    expect(findZoneByNeighborhood(withZeroDuplicate, 'Centro')?.id).toBe('z2');
  });

  it('persiste, deduplica e limpa IDs pendentes cuja taxa já foi definida', () => {
    expect(loadPendingFeeZoneIds()).toEqual([]);
    savePendingFeeZoneIds(['z3', 'z3', 'z4']);
    expect(loadPendingFeeZoneIds()).toEqual(['z3', 'z4']);

    const zones: DeliveryZone[] = [
      { id: 'z3', neighborhood: 'Estrela', feeCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z4', neighborhood: 'Novo', feeCents: 0, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    expect(filterActivePendingZoneIds(['z3', 'z4', 'z-pending-sync'], [])).toEqual(['z3', 'z4', 'z-pending-sync']);
    expect(filterActivePendingZoneIds(['z3', 'z4', 'z-pending-sync'], zones)).toEqual(['z4', 'z-pending-sync']);
  });
});
