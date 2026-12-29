import { describe, expect, it } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import {
  buildZoneSelectOptions,
  formatSelectedZoneDisplay,
  getCreateZoneInitialName,
} from './zoneSelectOptions';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'z2', neighborhood: 'Jardim América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('zoneSelectOptions', () => {
  it('formata exibição do seletor fechado e aberto em cada estado', () => {
    expect(formatSelectedZoneDisplay(true, 'Cen', 'z1', ZONES[0], '', false)).toBe('Cen');
    expect(formatSelectedZoneDisplay(false, '', 'custom', undefined, 'Vila Nova', false)).toBe('Vila Nova — Taxa avulsa');
    expect(formatSelectedZoneDisplay(false, '', 'custom', undefined, '', false)).toBe('Taxa avulsa');
    expect(formatSelectedZoneDisplay(false, '', 'z1', ZONES[0], '', false)).toBe('Centro — R$\u00A05,00');
    expect(formatSelectedZoneDisplay(false, '', 'z1', ZONES[0], '', true)).toBe('Centro — Sem taxa');
    expect(formatSelectedZoneDisplay(false, '', '', undefined, 'Indaiá', true)).toBe('Indaiá — Sem taxa');
    expect(formatSelectedZoneDisplay(false, '', '', undefined, '', false)).toBe('');
  });

  it('filtra opções ignorando acentos/abreviações e evita sugerir cadastro para bairros equivalentes', () => {
    const options = buildZoneSelectOptions(ZONES, 'america', new Set(['z2']), true);
    expect(options.map((o) => o.id)).toEqual(['z2', 'custom', '__create__']);
    expect(options[0].meta).toBe('R$\u00A08,00');
    expect(options[2].label).toBe('Cadastrar «america»');

    const zeroZones: DeliveryZone[] = [
      { id: 'z3', neighborhood: 'Bairro Novo', feeCents: 0, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    expect(buildZoneSelectOptions(zeroZones, '', new Set(['z3']), false)[0].meta).toBe('Sem taxa');

    expect(getCreateZoneInitialName(ZONES, 'Centro')).toBe('');
    expect(getCreateZoneInitialName(ZONES, 'Jd. América')).toBe('');
    expect(getCreateZoneInitialName(ZONES, 'Centro — R$ 5,00')).toBe('');
    expect(getCreateZoneInitialName(ZONES, 'A')).toBe('');
    expect(getCreateZoneInitialName(ZONES, 'Vila Nova')).toBe('Vila Nova');

    const exactOptions = buildZoneSelectOptions(ZONES, 'centro', new Set(), true);
    expect(exactOptions.find((o) => o.id === '__create__')?.label).toBe('Nova taxa / bairro');

    const aliasOptions = buildZoneSelectOptions(ZONES, 'Jd. América', new Set(), true);
    expect(aliasOptions.map((o) => o.id)).toEqual(['z2', 'custom', '__create__']);
    expect(aliasOptions.find((o) => o.id === '__create__')?.label).toBe('Nova taxa / bairro');
  });
});
