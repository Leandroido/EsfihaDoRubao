import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';

const { fetchMock, fetchCreditMock, settleCreditMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  fetchCreditMock: vi.fn(),
  settleCreditMock: vi.fn(),
}));

vi.mock('@/src/services/orderReportService', () => ({
  fetchOrdersByDateRange: fetchMock,
  fetchCreditOrders: fetchCreditMock,
}));

vi.mock('@/src/services/orderService', () => ({
  settleCreditOrder: settleCreditMock,
}));

vi.mock('@/src/services/dailyExpenseService', () => ({
  fetchDailyExpensesByRange: vi.fn(async () => []),
}));

import { ReportsPage } from '@/src/pages/ReportsPage';

const PRODUCTS: Product[] = [
  {
    id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, costCents: 250,
    ingredients: [{ ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 5, totalCostCents: 250 }],
    active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
  },
  {
    id: 'p2', name: 'Guaraná Lata', category: 'bebida', priceCents: 700, costCents: 0,
    ingredients: [], active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
  },
];

const ORDERS: Order[] = [
  {
    id: 'o1', orderNumber: '1900-01', operationDate: '2026-12-21', status: 'concluido', fulfillmentType: 'delivery',
    items: [
      { productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 3, notes: '' },
      { productId: 'p2', productName: 'Guaraná Lata', unitPriceCents: 700, quantity: 1, notes: '' },
    ],
    customerName: 'Ana', customerPhone: '', address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
    subtotalCents: 2650, deliveryFeeCents: 500, totalCents: 3150, paymentMethod: 'pix', changeForCents: null, changeDueCents: 0,
    notes: '', ownerId: 'u1', createdAt: '2026-12-21T19:00:00.000Z', updatedAt: '2026-12-21T19:00:00.000Z',
  },
];

const CREDIT_ORDERS: Order[] = [
  {
    id: 'o1',
    orderNumber: '2010-01',
    operationDate: '2026-12-26',
    status: 'concluido',
    fulfillmentType: 'retirada',
    items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 700, quantity: 2, notes: '' }],
    customerName: 'João Mendes',
    customerPhone: '(12) 99123-4567',
    address: { street: '', number: '', neighborhood: '', complement: '' },
    subtotalCents: 1400,
    deliveryFeeCents: 0,
    totalCents: 1400,
    paymentMethod: 'a_prazo',
    creditPaid: false,
    creditPaidAt: null,
    creditSettledMethod: null,
    changeForCents: null,
    changeDueCents: 0,
    notes: '',
    ownerId: 'u1',
    createdAt: '2026-12-26T20:10:01.000Z',
    updatedAt: '2026-12-26T20:10:01.000Z',
  },
  {
    id: 'o2',
    orderNumber: '2015-02',
    operationDate: '2026-12-26',
    status: 'concluido',
    fulfillmentType: 'retirada',
    items: [{ productId: 'p2', productName: 'Esfiha Queijo', unitPriceCents: 800, quantity: 1, notes: '' }],
    customerName: 'João Mendes',
    customerPhone: '(12) 99123-4567',
    address: { street: '', number: '', neighborhood: '', complement: '' },
    subtotalCents: 800,
    deliveryFeeCents: 0,
    totalCents: 800,
    paymentMethod: 'a_prazo',
    creditPaid: false,
    creditPaidAt: null,
    creditSettledMethod: null,
    changeForCents: null,
    changeDueCents: 0,
    notes: '',
    ownerId: 'u1',
    createdAt: '2026-12-26T20:15:02.000Z',
    updatedAt: '2026-12-26T20:15:02.000Z',
  },
];

describe('ReportsPage', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchCreditMock.mockReset();
    settleCreditMock.mockReset();
    fetchMock.mockResolvedValue({ orders: ORDERS, truncated: false });
    fetchCreditMock.mockResolvedValue({ orders: CREDIT_ORDERS, truncated: false });
    settleCreditMock.mockResolvedValue(undefined);
  });

  it('gera relatório de vendas e lucro por período e alterna para itens vendidos', async () => {
    const user = userEvent.setup();
    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);

    await waitFor(() => expect(screen.getAllByText(/R\$\s*31,50/).length).toBeGreaterThan(0));
    expect(screen.getByText(/Lucro estimado/i)).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s*12,00/).length).toBeGreaterThan(0);

    const startInput = screen.getByLabelText(/Data inicial/i);
    const endInput = screen.getByLabelText(/Data final/i);
    await user.clear(startInput);
    await user.type(startInput, '2026-12-01');
    await user.clear(endInput);
    await user.type(endInput, '2026-12-21');
    await user.click(screen.getByRole('button', { name: /Gerar relatório/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith('2026-12-01', '2026-12-21'));

    await user.click(screen.getByRole('button', { name: /Itens vendidos/i }));
    expect(screen.getByText('Esfiha Carne')).toBeInTheDocument();
    expect(screen.getByText('Guaraná Lata')).toBeInTheDocument();
    expect(screen.getByText('Sem ingredientes')).toBeInTheDocument();
  });

  it('exibe total de descontos no resumo de vendas quando houver pedidos com desconto', async () => {
    fetchMock.mockResolvedValueOnce({
      orders: [{ ...ORDERS[0], discountCents: 500, totalCents: 2650 }],
      truncated: false,
    });
    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);
    await waitFor(() => expect(screen.getByText(/Desc\.\s*-R\$\s*5,00/i)).toBeInTheDocument());
  });

  it('lista vendas a prazo agrupadas por cliente e confirma baixa escolhendo forma de pagamento', async () => {
    const user = userEvent.setup();
    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'A prazo' }));

    expect(await screen.findByText('João Mendes')).toBeInTheDocument();
    expect(screen.getByText('(12) 99123-4567')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Dar baixa' })).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Baixar todas' }));
    await user.click(screen.getByRole('button', { name: 'Dinheiro' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar baixa' }));

    await waitFor(() => {
      expect(settleCreditMock).toHaveBeenCalledWith('o1', 'dinheiro');
      expect(settleCreditMock).toHaveBeenCalledWith('o2', 'dinheiro');
    });
  });
});
