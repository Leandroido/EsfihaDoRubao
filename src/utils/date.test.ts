import { describe, expect, it } from 'vitest';
import { formatDateBr, formatTimeFromIso, generateOrderNumber, getLocalDateIso, getMonthStartIso, shiftLocalDateIso } from './date';

describe('date utils', () => {
  it('gera data local ISO YYYY-MM-DD', () => {
    expect(getLocalDateIso(new Date(2026, 4, 9, 18, 30))).toBe('2026-05-09');
  });

  it('formata data ISO para padrão brasileiro', () => {
    expect(formatDateBr('2026-12-21')).toBe('21/12/2026');
    expect(formatDateBr('invalida')).toBe('invalida');
  });

  it('formata horário a partir de timestamp ISO válido', () => {
    expect(formatTimeFromIso('invalid')).toBe('--:--');
    expect(formatTimeFromIso('2026-12-21T15:05:00.000Z')).toMatch(/\d{2}:\d{2}/);
  });

  it('gera número de pedido legível baseado no horário', () => {
    expect(generateOrderNumber(new Date(2026, 0, 1, 19, 8, 42))).toBe('1908-42');
  });

  it('desloca dias e obtém início do mês corretamente', () => {
    expect(shiftLocalDateIso('2026-03-02', -6)).toBe('2026-02-24');
    expect(getMonthStartIso(new Date(2026, 11, 21))).toBe('2026-12-01');
  });
});
