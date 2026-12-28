import { describe, expect, it } from 'vitest';
import {
  formatCents,
  formatCentsToInput,
  formatCurrencyMask,
  formatSignedCentsToInput,
  parseReaisToCents,
  parseSignedReaisToCents,
} from './currency';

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

  it('converte e formata centavos com sinal para ajuste de desconto em apps', () => {
    expect(parseSignedReaisToCents('-3,50')).toBe(-350);
    expect(parseSignedReaisToCents('7,00')).toBe(700);
    expect(parseSignedReaisToCents('-0,00')).toBe(0);
    expect(parseSignedReaisToCents('abc')).toBeNull();
    expect(formatSignedCentsToInput(-350)).toBe('-3,50');
    expect(formatSignedCentsToInput(700)).toBe('7,00');
    expect(formatSignedCentsToInput(0)).toBe('');
  });

  it('aplica máscara monetária completando os decimais', () => {
    expect(formatCurrencyMask('')).toBe('');
    expect(formatCurrencyMask('abc')).toBe('');
    expect(formatCurrencyMask('6')).toBe('0,06');
    expect(formatCurrencyMask('600')).toBe('6,00');
    expect(formatCurrencyMask('6,008')).toBe('60,08');
    expect(formatCurrencyMask('32,50')).toBe('32,50');
    expect(formatCurrencyMask('0')).toBe('0,00');
  });
});
