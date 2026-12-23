import { describe, expect, it } from 'vitest';
import type { MeasurementUnit, UnitConversion } from '@/src/types/catalog';
import {
  convertQuantity,
  formatConversionNumber,
  formatUnitLabel,
  getAvailableUnitOptions,
  parsePositiveFactor,
} from './unitConversion';

const UNITS: MeasurementUnit[] = [
  { id: 'u1', code: 'cx', name: 'Caixa', active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
  { id: 'u2', code: 'fd', name: 'Fardo', active: false, ownerId: 'o1', createdAt: '', updatedAt: '' },
];

const CONVERSIONS: UnitConversion[] = [
  { id: 'c1', fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
  { id: 'c2', fromUnit: 'cx', toUnit: 'kg', factor: 5, active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
  { id: 'c3', fromUnit: 'l', toUnit: 'ml', factor: 1000, active: false, ownerId: 'o1', createdAt: '', updatedAt: '' },
];

describe('unitConversion', () => {
  it('converte direto, inverso e encadeado e ignora regras inativas', () => {
    expect(convertQuantity(1, 'kg', 'g', CONVERSIONS)).toBe(1000);
    expect(convertQuantity(2500, 'g', 'kg', CONVERSIONS)).toBe(2.5);
    expect(convertQuantity(2, 'cx', 'g', CONVERSIONS)).toBe(10000);
    expect(convertQuantity(3, 'kg', 'kg', CONVERSIONS)).toBe(3);
    expect(convertQuantity(1, 'l', 'ml', CONVERSIONS)).toBeNull();
    expect(convertQuantity(1, 'un', 'g', CONVERSIONS)).toBeNull();
  });

  it('mescla unidades padrão com unidades customizadas ativas e formata rótulos', () => {
    const options = getAvailableUnitOptions(UNITS);
    expect(options.some((o) => o.code === 'cx')).toBe(true);
    expect(options.some((o) => o.code === 'fd')).toBe(false);
    expect(formatUnitLabel('cx', UNITS)).toBe('Caixa (cx)');
    expect(formatUnitLabel('kg', UNITS)).toBe('Quilo (kg)');
  });

  it('faz parse e formatação de fatores positivos', () => {
    expect(parsePositiveFactor('1000')).toBe(1000);
    expect(parsePositiveFactor('0,5')).toBe(0.5);
    expect(parsePositiveFactor('0')).toBeNull();
    expect(parsePositiveFactor('-2')).toBeNull();
    expect(formatConversionNumber(1000)).toBe('1.000');
  });
});
