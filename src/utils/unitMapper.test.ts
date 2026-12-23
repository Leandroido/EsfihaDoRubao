import { describe, expect, it } from 'vitest';
import type { MeasurementUnit, UnitConversion } from '@/src/types/catalog';
import {
  buildMeasurementUnitPayload,
  buildUnitConversionPayload,
  mapFirestoreDocToMeasurementUnit,
  mapFirestoreDocToUnitConversion,
  validateMeasurementUnitInput,
  validateUnitConversionInput,
} from './unitMapper';

const UNITS: MeasurementUnit[] = [
  { id: 'u1', code: 'kg', name: 'Quilo', active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
];

const CONVERSIONS: UnitConversion[] = [
  { id: 'c1', fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
];

describe('unitMapper', () => {
  it('sanitiza e mapeia unidades de medida', () => {
    expect(buildMeasurementUnitPayload({ code: ' CX ', name: ' Caixa ', active: true })).toEqual({
      code: 'cx',
      name: 'Caixa',
      active: true,
    });
    const mapped = mapFirestoreDocToMeasurementUnit('u2', { code: 'G', name: 'Grama', active: true, ownerId: 'o1' }, () => 'iso');
    expect(mapped).toMatchObject({ id: 'u2', code: 'g', name: 'Grama', createdAt: 'iso' });
  });

  it('sanitiza e mapeia conversões de unidades', () => {
    expect(buildUnitConversionPayload({ fromUnit: ' KG ', toUnit: ' G ', factor: 1000, active: true })).toEqual({
      fromUnit: 'kg',
      toUnit: 'g',
      factor: 1000,
      active: true,
    });
    const mapped = mapFirestoreDocToUnitConversion('c2', { fromUnit: 'L', toUnit: 'ML', factor: 1000, active: true, ownerId: 'o1' }, () => 'iso');
    expect(mapped).toMatchObject({ id: 'c2', fromUnit: 'l', toUnit: 'ml', factor: 1000 });
  });

  it('valida duplicidade e limites em unidades e conversões', () => {
    expect(validateMeasurementUnitInput({ code: 'kg', name: 'Quilo 2', active: true }, UNITS)).not.toBeNull();
    expect(validateMeasurementUnitInput({ code: 'kg', name: 'Quilo', active: true }, UNITS, 'u1')).toBeNull();
    expect(validateMeasurementUnitInput({ code: 'cx', name: 'Caixa', active: true }, UNITS)).toBeNull();
    expect(validateMeasurementUnitInput({ code: 'bad code', name: 'Erro', active: true }, UNITS)).not.toBeNull();

    expect(validateUnitConversionInput({ fromUnit: 'g', toUnit: 'kg', factor: 0.001, active: true }, CONVERSIONS)).not.toBeNull();
    expect(validateUnitConversionInput({ fromUnit: 'kg', toUnit: 'kg', factor: 1, active: true }, CONVERSIONS)).not.toBeNull();
    expect(validateUnitConversionInput({ fromUnit: 'cx', toUnit: 'kg', factor: 5, active: true }, CONVERSIONS)).toBeNull();
    expect(validateUnitConversionInput({ fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true }, CONVERSIONS, 'c1')).toBeNull();
  });
});
