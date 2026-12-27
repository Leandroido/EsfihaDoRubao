import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CreditSalesReportSection } from '@/src/components/CreditSalesReportSection';
import type { Order } from '@/src/types/order';

const ORDERS: Order[] = [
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

describe('CreditSalesReportSection', () => {
  it('lista clientes e vendas em aberto e confirma baixa escolhendo a forma de pagamento', async () => {
    const user = userEvent.setup();
    const onSettleOrders = vi.fn(async () => null);

    render(
      <CreditSalesReportSection
        orders={ORDERS}
        loading={false}
        error={null}
        truncated={false}
        onSettleOrders={onSettleOrders}
      />,
    );

    expect(screen.getByText('João Mendes')).toBeInTheDocument();
    expect(screen.getByText('(12) 99123-4567')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Dar baixa' })).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Baixar todas' }));
    await user.click(screen.getByRole('button', { name: 'Dinheiro' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar baixa' }));

    await waitFor(() => {
      expect(onSettleOrders).toHaveBeenCalledWith(['o1', 'o2'], 'dinheiro');
    });
  });
});
