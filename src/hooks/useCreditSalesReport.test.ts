import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Order } from '@/src/types/order';
import { useCreditSalesReport } from './useCreditSalesReport';

const BASE_ADDRESS = { street: '', number: '', neighborhood: '', complement: '' };

const ORDERS: Order[] = [
  {
    id: 'o1', orderNumber: '2010-01', operationDate: '2026-12-26', status: 'concluido', fulfillmentType: 'retirada',
    items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 700, quantity: 2, notes: '' }],
    customerName: 'João Mendes', customerPhone: '(12) 99123-4567', address: BASE_ADDRESS,
    subtotalCents: 1400, deliveryFeeCents: 0, totalCents: 1400, paymentMethod: 'a_prazo',
    creditPaid: false, creditPaidAt: null, creditSettledMethod: null,
    changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'u1',
    createdAt: '2026-12-26T20:10:01.000Z', updatedAt: '2026-12-26T20:10:01.000Z',
  },
  {
    id: 'o2', orderNumber: '2015-02', operationDate: '2026-12-26', status: 'concluido', fulfillmentType: 'retirada',
    items: [{ productId: 'p2', productName: 'Esfiha Queijo', unitPriceCents: 800, quantity: 1, notes: '' }],
    customerName: 'Maria Silva', customerPhone: '(12) 98888-7777', address: BASE_ADDRESS,
    subtotalCents: 800, deliveryFeeCents: 0, totalCents: 800, paymentMethod: 'a_prazo',
    creditPaid: true, creditPaidAt: '2026-12-26T21:00:00.000Z', creditSettledMethod: 'pix',
    changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'u1',
    createdAt: '2026-12-26T20:15:02.000Z', updatedAt: '2026-12-26T21:00:00.000Z',
  },
];

describe('useCreditSalesReport', () => {
  it('filtra clientes por status em aberto/pagas e busca por nome ou telefone', () => {
    const onSettleOrders = vi.fn(async () => null);
    const { result } = renderHook(() => useCreditSalesReport(ORDERS, onSettleOrders));

    expect(result.current.filteredCustomers).toHaveLength(1);
    expect(result.current.filteredCustomers[0].customerName).toBe('João Mendes');

    act(() => { result.current.setFilter('pagas'); });
    expect(result.current.filteredCustomers).toHaveLength(1);
    expect(result.current.filteredCustomers[0].customerName).toBe('Maria Silva');

    act(() => {
      result.current.setFilter('todas');
      result.current.setSearch('99123');
    });
    expect(result.current.filteredCustomers).toHaveLength(1);
    expect(result.current.filteredCustomers[0].customerName).toBe('João Mendes');
  });

  it('executa quitação com sucesso e preserva modal com erro se falhar', async () => {
    const onSettleOrders = vi.fn<() => Promise<string | null>>()
      .mockResolvedValueOnce('Falha de rede')
      .mockResolvedValueOnce(null);
    const { result } = renderHook(() => useCreditSalesReport(ORDERS, onSettleOrders));

    act(() => {
      result.current.setPending({ label: 'pedido #2010-01', orderIds: ['o1'], totalCents: 1400 });
      result.current.setSettleMethod('dinheiro');
    });

    await act(async () => { await result.current.handleConfirmSettle(); });
    expect(result.current.actionError).toBe('Falha de rede');
    expect(result.current.pending).not.toBeNull();

    await act(async () => { await result.current.handleConfirmSettle(); });
    expect(onSettleOrders).toHaveBeenLastCalledWith(['o1'], 'dinheiro');
    expect(result.current.actionError).toBeNull();
    expect(result.current.pending).toBeNull();
  });
});
