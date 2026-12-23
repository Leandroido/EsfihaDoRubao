import { describe, expect, it } from 'vitest';
import { formatCents, formatCentsToInput, parseReaisToCents } from './currency';

describe('currency utils', () => {
  it('formata centavos inteiros em Real brasileiro', () => {
    expect(formatCents(0)).toMatch(/0,00/);
    expect(formatCents(1250)).toMatch(/12,50/);
    expect(formatCents(105000)).toMatch(/1\.050,00/);
    expect(formatCents(Number.NaN)).toMatch(/0,00/);
  });

  it('converte texto digitado em centavos inteiros', () => {
    expect(parseReaisToCents('12,50')).toBe(1250);
    expect(parseReaisToCents('12.5')).toBe(1250);
    expect(parseReaisToCents('R$ 8,00')).toBe(800);
    expect(parseReaisToCents('1.234,56')).toBe(123456);
    expect(parseReaisToCents('')).toBeNull();
    expect(parseReaisToCents('abc')).toBeNull();
    expect(parseReaisToCents('-5,00')).toBeNull();
  });

  it('formata centavos para campo de texto editável', () => {
    expect(formatCentsToInput(1250)).toBe('12,50');
    expect(formatCentsToInput(0)).toBe('0,00');
    expect(formatCentsToInput(-100)).toBe('0,00');
  });
});
