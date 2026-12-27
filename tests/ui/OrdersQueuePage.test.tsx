import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Order } from '@/src/types/order';

const { deleteOrderMock } = vi.hoisted(() => ({
  deleteOrderMock: vi.fn(async () => undefined),
}));

const SAMPLE_ORDER: Order = {
  id: 'o1',
  orderNumber: '2015-00',
  operationDate: '2026-12-21',
  status: 'em_preparo',
  fulfillmentType: 'retirada',
  items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: '' }],
  customerName: 'Ana',
  customerPhone: '',
  address: { street: '', number: '', neighborhood: '', complement: '' },
  subtotalCents: 1300,
  deliveryFeeCents: 0,
  totalCents: 1300,
  paymentMethod: 'pix',
  changeForCents: null,
  changeDueCents: 0,
  notes: '',
  ownerId: 'u1',
  createdAt: '2026-12-21T23:15:00.000Z',
  updatedAt: '2026-12-21T23:15:00.000Z',
};

const SAMPLE_ORDERS: Order[] = [
  SAMPLE_ORDER,
  {
    ...SAMPLE_ORDER,
    id: 'o2',
    orderNumber: '2030-00',
    fulfillmentType: 'delivery',
    address: { street: 'Av. Brasil', number: '100', neighborhood: 'Centro', complement: '' },
    subtotalCents: 2000,
    deliveryFeeCents: 700,
    totalCents: 2700,
    createdAt: '2026-12-21T23:30:00.000Z',
  },
  {
    ...SAMPLE_ORDER,
    id: 'o3',
    orderNumber: '2045-00',
    status: 'cancelado',
    fulfillmentType: 'delivery',
    subtotalCents: 1500,
    deliveryFeeCents: 800,
    totalCents: 2300,
    createdAt: '2026-12-21T23:45:00.000Z',
  },
];

vi.mock('@/src/services/orderService', () => ({
  subscribeOrdersByDate: vi.fn((_o: string, _d: string, onData: (orders: Order[]) => void) => {
    onData(SAMPLE_ORDERS);
    return vi.fn();
  }),
  updateOrderStatus: vi.fn(async () => undefined),
  deleteOrder: deleteOrderMock,
}));

import { OrdersQueuePage } from '@/src/pages/OrdersQueuePage';

describe('OrdersQueuePage', () => {
  it('permite que admin abra confirmação e exclua o pedido', async () => {
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByText('Lucro bruto')).toBeInTheDocument();
    expect(screen.getByText('Gastos do dia')).toBeInTheDocument();
    expect(screen.getByText('Lucro líquido')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Incluir gastos' })).toBeInTheDocument();
    expect(screen.queryByText('Gastos:')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Excluir pedido #2015-00/i }));
    expect(screen.getByRole('dialog', { name: /Excluir pedido #2015-00/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir pedido' }));
    expect(deleteOrderMock).toHaveBeenCalledWith('o1');
  });

  it('oculta botão de exclusão e faixa de lucro para atendente comum', () => {
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Excluir pedido/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Lucro bruto')).not.toBeInTheDocument();
    expect(screen.queryByText('Lucro líquido')).not.toBeInTheDocument();
  });

  it('mostra total de itens vendidos e botão com total de taxas do dia ignorando cancelados', async () => {
    const user = userEvent.setup();
    const onOpenFeesReport = vi.fn();
    render(
      <OrdersQueuePage
        ownerId="u1"
        storeSettings={null}
        onPrintOrder={vi.fn()}
        onOpenFeesReport={onOpenFeesReport}
      />,
    );

    expect(screen.getByText('Itens:')).toBeInTheDocument();
    expect(screen.getByText('R$ 33,00')).toBeInTheDocument();
    expect(screen.getByText('Total:')).toBeInTheDocument();
    expect(screen.getByText('R$ 40,00')).toBeInTheDocument();

    const feesBtn = screen.getByRole('button', { name: /Taxas:.*7,00/i });
    await user.click(feesBtn);

    expect(onOpenFeesReport).toHaveBeenCalledTimes(1);
    const payload = onOpenFeesReport.mock.calls[0][0];
    expect(payload.totalFeesCents).toBe(700);
    expect(payload.orders).toHaveLength(1);
    expect(payload.orders[0].id).toBe('o2');
  });
});
