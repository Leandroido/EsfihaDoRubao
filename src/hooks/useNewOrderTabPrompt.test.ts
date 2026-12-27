import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomerLookupResult } from '@/src/types/customer';
import { useNewOrderTabPrompt } from './useNewOrderTabPrompt';

const MATCH: CustomerLookupResult = {
  customerName: 'Ricardo Lima',
  customerPhone: '(12) 98888-7777',
  address: { street: 'Av. Brasil', number: '120', neighborhood: 'Centro', complement: '' },
  deliveryFeeCents: 600,
  deliveryNotes: 'Interfone quebrado',
  source: 'customer',
};

describe('useNewOrderTabPrompt', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('busca cliente após debounce de 300ms, preenche nome vazio e limpa ao confirmar', async () => {
    const lookup = vi.fn(async () => MATCH);
    const onConfirm = vi.fn();
    const { result } = renderHook(() =>
      useNewOrderTabPrompt({ onLookupCustomerByPhone: lookup, onConfirm }),
    );

    act(() => result.current.handlePhoneChange('1234'));
    await act(async () => { vi.advanceTimersByTime(350); });
    expect(lookup).not.toHaveBeenCalled();

    act(() => result.current.handlePhoneChange('(12) 98888-7777'));
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(lookup).toHaveBeenCalledWith('(12) 98888-7777');
    expect(result.current.customerMatch).toEqual(MATCH);
    expect(result.current.name).toBe('Ricardo Lima');

    act(() => result.current.handleSubmit());
    expect(onConfirm).toHaveBeenCalledWith('Ricardo Lima', '(12) 98888-7777', MATCH);
    expect(result.current.name).toBe('');
    expect(result.current.phone).toBe('');
    expect(result.current.customerMatch).toBeNull();
  });

  it('preserva nome já digitado e trata falha da busca sem lançar erro', async () => {
    const lookup = vi.fn(async () => {
      throw new Error('offline');
    });
    const onConfirm = vi.fn();
    const { result } = renderHook(() =>
      useNewOrderTabPrompt({ onLookupCustomerByPhone: lookup, onConfirm }),
    );

    act(() => {
      result.current.setName('Outro Nome');
      result.current.handlePhoneChange('12999991111');
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });

    expect(result.current.name).toBe('Outro Nome');
    expect(result.current.customerMatch).toBeNull();
  });
});
