import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MeasurementUnit, UnitConversion } from '@/src/types/catalog';
import { useMeasurementUnits } from './useMeasurementUnits';

const UNITS: MeasurementUnit[] = [
  { id: 'u1', code: 'kg', name: 'Quilo', active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
];
const CONVERSIONS: UnitConversion[] = [
  { id: 'c1', fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
];

const createUnit = vi.fn(async () => 'u2');
const createConv = vi.fn(async () => 'c2');
const seedDefaults = vi.fn(async () => undefined);

vi.mock('@/src/services/measurementUnitService', () => ({
  subscribeMeasurementUnits: vi.fn((cb: (u: MeasurementUnit[]) => void) => { cb(UNITS); return vi.fn(); }),
  createMeasurementUnit: (...args: unknown[]) => createUnit(...(args as [])),
  updateMeasurementUnit: vi.fn(),
  toggleMeasurementUnitActive: vi.fn(),
  deleteMeasurementUnit: vi.fn(),
  seedDefaultUnitsAndConversions: (...args: unknown[]) => seedDefaults(...(args as [])),
}));

vi.mock('@/src/services/unitConversionService', () => ({
  subscribeUnitConversions: vi.fn((cb: (c: UnitConversion[]) => void) => { cb(CONVERSIONS); return vi.fn(); }),
  createUnitConversion: (...args: unknown[]) => createConv(...(args as [])),
  updateUnitConversion: vi.fn(),
  toggleUnitConversionActive: vi.fn(),
  deleteUnitConversion: vi.fn(),
}));

describe('useMeasurementUnits', () => {
  it('assina listas, valida duplicidade e salva novas unidades e conversões', async () => {
    const { result } = renderHook(() => useMeasurementUnits('o1'));
    expect(result.current.units).toHaveLength(1);
    expect(result.current.conversions).toHaveLength(1);

    let dupErr: string | null = null;
    await act(async () => {
      dupErr = await result.current.saveUnit({ code: 'kg', name: 'Outro', active: true });
    });
    expect(dupErr).not.toBeNull();
    expect(createUnit).not.toHaveBeenCalled();

    let okUnit: string | null = 'err';
    let okConv: string | null = 'err';
    await act(async () => {
      okUnit = await result.current.saveUnit({ code: 'cx', name: 'Caixa', active: true });
      okConv = await result.current.saveConversion({ fromUnit: 'cx', toUnit: 'kg', factor: 5, active: true });
      await result.current.seedDefaults();
    });
    expect(okUnit).toBeNull();
    expect(okConv).toBeNull();
    expect(createUnit).toHaveBeenCalledTimes(1);
    expect(createConv).toHaveBeenCalledTimes(1);
    expect(seedDefaults).toHaveBeenCalledTimes(1);
  });
});
