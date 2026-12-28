import { describe, expect, it } from 'vitest';
import {
  calculateElapsedMinutes,
  formatWaitDuration,
  getOrderCardBorderClass,
  getOrderWaitTimeInfo,
  getWaitTimeUrgency,
} from './orderTime';

describe('orderTime', () => {
  describe('formatWaitDuration', () => {
    it('formata menos de 1 minuto', () => {
      expect(formatWaitDuration(0)).toBe('< 1 min');
      expect(formatWaitDuration(0.8)).toBe('< 1 min');
    });

    it('formata minutos inferiores a 1 hora', () => {
      expect(formatWaitDuration(1)).toBe('1 min');
      expect(formatWaitDuration(15)).toBe('15 min');
      expect(formatWaitDuration(30)).toBe('30 min');
      expect(formatWaitDuration(59)).toBe('59 min');
    });

    it('formata horas e minutos quando atinge ou supera 1 hora', () => {
      expect(formatWaitDuration(60)).toBe('1h');
      expect(formatWaitDuration(61)).toBe('1h 1min');
      expect(formatWaitDuration(75)).toBe('1h 15min');
      expect(formatWaitDuration(120)).toBe('2h');
      expect(formatWaitDuration(125)).toBe('2h 5min');
    });
  });

  describe('getWaitTimeUrgency', () => {
    it('retorna green até 30 minutos', () => {
      expect(getWaitTimeUrgency(0)).toBe('green');
      expect(getWaitTimeUrgency(15)).toBe('green');
      expect(getWaitTimeUrgency(30)).toBe('green');
    });

    it('retorna yellow após 30 minutos e até 60 minutos', () => {
      expect(getWaitTimeUrgency(31)).toBe('yellow');
      expect(getWaitTimeUrgency(45)).toBe('yellow');
      expect(getWaitTimeUrgency(60)).toBe('yellow');
    });

    it('retorna red após 1 hora', () => {
      expect(getWaitTimeUrgency(61)).toBe('red');
      expect(getWaitTimeUrgency(90)).toBe('red');
      expect(getWaitTimeUrgency(120)).toBe('red');
    });
  });

  describe('calculateElapsedMinutes', () => {
    it('retorna 0 para datas inválidas', () => {
      expect(calculateElapsedMinutes('data-invalida')).toBe(0);
    });

    it('calcula a diferença correta em minutos', () => {
      const now = new Date('2026-12-28T14:30:00Z').getTime();
      const created20MinAgo = '2026-12-28T14:10:00Z';
      expect(calculateElapsedMinutes(created20MinAgo, now)).toBe(20);
    });

    it('não retorna valor negativo se data estiver no futuro', () => {
      const now = new Date('2026-12-28T14:00:00Z').getTime();
      const inFuture = '2026-12-28T14:10:00Z';
      expect(calculateElapsedMinutes(inFuture, now)).toBe(0);
    });
  });

  describe('getOrderWaitTimeInfo', () => {
    const baseNow = new Date('2026-12-28T15:00:00Z').getTime();

    it('retorna null para pedidos cancelados', () => {
      expect(getOrderWaitTimeInfo('2026-12-28T14:45:00Z', 'cancelado', undefined, baseNow)).toBeNull();
    });

    it('retorna info ativa verde para pedido recente', () => {
      const info = getOrderWaitTimeInfo('2026-12-28T14:40:00Z', 'em_preparo', undefined, baseNow);
      expect(info).toEqual({
        elapsedMinutes: 20,
        formattedText: '20 min',
        urgency: 'green',
        isFinished: false,
      });
    });

    it('retorna info ativa amarela para pedido entre 31 e 60 minutos', () => {
      const info = getOrderWaitTimeInfo('2026-12-28T14:20:00Z', 'em_preparo', undefined, baseNow);
      expect(info).toEqual({
        elapsedMinutes: 40,
        formattedText: '40 min',
        urgency: 'yellow',
        isFinished: false,
      });
    });

    it('retorna info ativa vermelha para pedido com mais de 1 hora', () => {
      const info = getOrderWaitTimeInfo('2026-12-28T13:45:00Z', 'saiu_para_entrega', undefined, baseNow);
      expect(info).toEqual({
        elapsedMinutes: 75,
        formattedText: '1h 15min',
        urgency: 'red',
        isFinished: false,
      });
    });

    it('retorna info finalizada para pedidos concluídos', () => {
      const created = '2026-12-28T14:00:00Z';
      const updated = '2026-12-28T14:25:00Z';
      const info = getOrderWaitTimeInfo(created, 'concluido', updated, baseNow);
      expect(info).toEqual({
        elapsedMinutes: 25,
        formattedText: '25 min',
        urgency: 'completed',
        isFinished: true,
      });
    });
  });

  describe('getOrderCardBorderClass', () => {
    it('retorna borda verde para urgência green', () => {
      expect(getOrderCardBorderClass('green')).toBe('border-2 border-emerald-500');
    });

    it('retorna borda amarela para urgência yellow', () => {
      expect(getOrderCardBorderClass('yellow')).toBe('border-2 border-amber-500');
    });

    it('retorna borda vermelha para urgência red', () => {
      expect(getOrderCardBorderClass('red')).toBe('border-2 border-red-500');
    });

    it('retorna borda padrão para concluído ou null', () => {
      expect(getOrderCardBorderClass('completed')).toBe('border-2 border-[#E6E2DC]');
      expect(getOrderCardBorderClass(null)).toBe('border-2 border-[#E6E2DC]');
      expect(getOrderCardBorderClass(undefined)).toBe('border-2 border-[#E6E2DC]');
    });
  });
});
