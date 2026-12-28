import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOrderWaitTime } from './useOrderWaitTime';

describe('useOrderWaitTime', () => {
  const baseNow = new Date('2026-12-28T15:00:00Z').getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(baseNow);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retorna informações de tempo de espera e atualiza periodicamente', () => {
    const created = '2026-12-28T14:40:00Z'; // 20 min
    const { result } = renderHook(() => useOrderWaitTime(created, 'em_preparo'));

    expect(result.current).toEqual({
      elapsedMinutes: 20,
      formattedText: '20 min',
      urgency: 'green',
      isFinished: false,
    });

    // Avança 15 minutos (total 35 min -> vira amarelo)
    act(() => {
      vi.advanceTimersByTime(15 * 60_000);
    });

    expect(result.current).toEqual({
      elapsedMinutes: 35,
      formattedText: '35 min',
      urgency: 'yellow',
      isFinished: false,
    });

    // Avança mais 30 minutos (total 65 min -> vira vermelho)
    act(() => {
      vi.advanceTimersByTime(30 * 60_000);
    });

    expect(result.current).toEqual({
      elapsedMinutes: 65,
      formattedText: '1h 5min',
      urgency: 'red',
      isFinished: false,
    });
  });

  it('não cria intervalo para pedidos concluídos ou cancelados', () => {
    const created = '2026-12-28T14:00:00Z';
    const { result } = renderHook(() => useOrderWaitTime(created, 'cancelado'));
    expect(result.current).toBeNull();
  });
});
