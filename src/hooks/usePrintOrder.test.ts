import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '@/src/types/order';
import { usePrintOrder } from './usePrintOrder';

const SAMPLE_ORDER: Order = {
  id: 'o1', orderNumber: '1930-00', operationDate: '2026-12-21', status: 'em_preparo', fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Esfiha Queijo', unitPriceCents: 700, quantity: 2, notes: '' }],
  customerName: 'João', customerPhone: '',
  address: { street: 'Rua B', number: '45', neighborhood: 'Centro', complement: '' },
  subtotalCents: 1400, deliveryFeeCents: 600, totalCents: 2000,
  paymentMethod: 'pix', changeForCents: null, changeDueCents: 0, notes: '',
  ownerId: 'u1', createdAt: '2026-12-21T22:30:00.000Z', updatedAt: '2026-12-21T22:30:00.000Z',
};

describe('usePrintOrder', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('print', vi.fn());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('salva largura da bobina e aciona window.print com o pedido selecionado', () => {
    const { result } = renderHook(() => usePrintOrder());
    act(() => {
      result.current.setReceiptWidth('58mm');
      result.current.triggerBrowserPrint(SAMPLE_ORDER);
    });
    expect(result.current.receiptWidth).toBe('58mm');
    expect(localStorage.getItem('esfihadorubao:receipt-width')).toBe('58mm');
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(window.print).toHaveBeenCalledTimes(1);
  });

  it('abre a prévia imediatamente e dispara window.print ao usar openAndPrint', () => {
    const { result } = renderHook(() => usePrintOrder());
    act(() => {
      result.current.openAndPrint(SAMPLE_ORDER);
    });
    expect(result.current.previewOpen).toBe(true);
    expect(result.current.orderToPrint?.id).toBe('o1');
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
