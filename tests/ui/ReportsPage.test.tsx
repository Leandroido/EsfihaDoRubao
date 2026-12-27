import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));

vi.mock('@/src/services/orderReportService', () => ({
  fetchOrdersByDateRange: fetchMock,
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

describe('ReportsPage', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ orders: ORDERS, truncated: false });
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
});
