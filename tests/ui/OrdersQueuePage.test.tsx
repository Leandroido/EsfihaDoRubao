import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Order } from '@/src/types/order';

const { assignOrderMotoboyMock, deleteOrderMock } = vi.hoisted(() => ({
  assignOrderMotoboyMock: vi.fn(async () => undefined),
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
  assignOrderMotoboy: assignOrderMotoboyMock,
  deleteOrder: deleteOrderMock,
}));

import { OrdersQueuePage } from '@/src/pages/OrdersQueuePage';
import { updateOrderStatus } from '@/src/services/orderService';
import type { DailyExpense } from '@/src/types/expense';

const incrementFeeMock = vi.fn<(...args: unknown[]) => Promise<void>>(async () => undefined);
const adjustFeeMock = vi.fn<(...args: unknown[]) => Promise<void>>(async () => undefined);
const dailyMotoboysState: { items: DailyExpense[] } = { items: [] };

vi.mock('@/src/services/expenseTypeService', () => ({
  subscribeExpenseTypes: vi.fn((onData: (items: unknown[]) => void) => {
    onData([]);
    return vi.fn();
  }),
  createExpenseType: vi.fn(),
  updateExpenseType: vi.fn(),
  deleteExpenseType: vi.fn(),
}));

vi.mock('@/src/services/dailyExpenseService', () => ({
  subscribeDailyExpensesByDate: vi.fn((_d: string, onData: (items: unknown[]) => void) => {
    onData([]);
    return vi.fn();
  }),
  createDailyExpense: vi.fn(),
  updateDailyExpense: vi.fn(),
  deleteDailyExpense: vi.fn(),
}));

vi.mock('@/src/services/dailyExpenseOps', () => ({
  fetchLatestDailyExpensesBefore: vi.fn(async () => null),
  subscribeDailyMotoboysByDate: vi.fn((_d: string, onData: (items: DailyExpense[]) => void) => {
    onData(dailyMotoboysState.items);
    return vi.fn();
  }),
  incrementMotoboyExpenseById: (...args: unknown[]) => incrementFeeMock(...args),
  adjustMotoboyExpenseById: (...args: unknown[]) => adjustFeeMock(...args),
}));

describe('OrdersQueuePage', () => {
  it('permite que admin abra confirmação e exclua o pedido', async () => {
    dailyMotoboysState.items = [];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByText('Lucro bruto')).toBeInTheDocument();
    expect(screen.getByText('Gastos do dia')).toBeInTheDocument();
    expect(screen.getByText('Lucro líquido')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Incluir gastos' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir o Serviço' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar gastos do dia' })).toBeInTheDocument();
    expect(screen.queryByText('Gastos:')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Excluir pedido #2015-00/i }));
    expect(screen.getByRole('dialog', { name: /Excluir pedido #2015-00/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir pedido' }));
    expect(deleteOrderMock).toHaveBeenCalledWith('o1');
  });

  it('abre a tela de gastos ao clicar em Abrir o Serviço e no ícone de editar gastos', async () => {
    dailyMotoboysState.items = [];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Abrir o Serviço' }));
    expect(screen.getByRole('dialog', { name: /Gastos do dia/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog', { name: /Gastos do dia/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar gastos do dia' }));
    expect(screen.getByRole('dialog', { name: /Gastos do dia/i })).toBeInTheDocument();
  });

  it('oculta botão de exclusão, Abrir o Serviço e faixa de lucro para atendente comum', () => {
    dailyMotoboysState.items = [];
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Excluir pedido/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir o Serviço' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar gastos do dia' })).not.toBeInTheDocument();
    expect(screen.queryByText('Lucro bruto')).not.toBeInTheDocument();
    expect(screen.queryByText('Lucro líquido')).not.toBeInTheDocument();
  });

  it('mostra total de itens vendidos e botão com total de taxas do dia ignorando cancelados', async () => {
    dailyMotoboysState.items = [];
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

    expect(screen.getByText('Pedidos/Concluídos:')).toBeInTheDocument();
    expect(screen.getByText('2/0')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*40,00\s*\/\s*R\$\s*0,00/)).toBeInTheDocument();
    expect(screen.getByText('Sem taxas:')).toBeInTheDocument();
    expect(screen.getByText('R$ 33,00')).toBeInTheDocument();

    const feesBtn = screen.getByRole('button', { name: /Taxas:.*7,00/i });
    await user.click(feesBtn);

    expect(onOpenFeesReport).toHaveBeenCalledTimes(1);
    const payload = onOpenFeesReport.mock.calls[0][0];
    expect(payload.totalFeesCents).toBe(700);
    expect(payload.orders).toHaveLength(1);
    expect(payload.orders[0].id).toBe('o2');
  });

  it('atendente seleciona automaticamente único motoboy do dia e soma taxa ao sair para entrega', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Saiu para entrega' }));

    expect(updateOrderStatus).toHaveBeenCalledWith('o2', 'saiu_para_entrega', {
      expenseTypeId: 'm1',
      name: 'Motoboy 1',
      feeAppliedCents: 700,
    });
    expect(incrementFeeMock).toHaveBeenCalledWith('d1', 700);
    expect(await screen.findByText(/saiu com Motoboy 1/i)).toBeInTheDocument();
  });

  it('atendente abre modal para escolher motoboy quando há mais de um no dia', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd2', operationDate: '2026-12-27', expenseTypeId: 'm2', expenseName: 'Motoboy 2', expenseRole: 'motoboy', amountCents: 700, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Saiu para entrega' }));
    expect(screen.getByRole('dialog', { name: /Selecionar motoboy/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Motoboy 2/i }));
    expect(updateOrderStatus).toHaveBeenCalledWith('o2', 'saiu_para_entrega', {
      expenseTypeId: 'm2',
      name: 'Motoboy 2',
      feeAppliedCents: 700,
    });
    expect(incrementFeeMock).toHaveBeenCalledWith('d2', 700);
  });

  it('soma valores vendidos sem taxas considerando desconto para fechar com Taxas', async () => {
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([{ ...SAMPLE_ORDER, fulfillmentType: 'delivery', subtotalCents: 3000, deliveryFeeCents: 700, discountCents: 500, totalCents: 3200 }]);
      return vi.fn();
    });
    render(<OrdersQueuePage ownerId="u1" storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.getByText('Sem taxas:')).toBeInTheDocument();
    expect(screen.getByText('R$ 25,00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Taxas:\s*R\$\s*7,00/i })).toBeInTheDocument();
    expect(screen.queryByText('Descontos:')).not.toBeInTheDocument();
  });

  it('permite selecionar motoboy diretamente na fila de pedidos', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd2', operationDate: '2026-12-27', expenseTypeId: 'm2', expenseName: 'Motoboy 2', expenseRole: 'motoboy', amountCents: 700, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /Selecionar motoboy do pedido #2030-00/i }));
    expect(screen.getByRole('dialog', { name: /Selecionar motoboy/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Motoboy 2/i }));
    expect(assignOrderMotoboyMock).toHaveBeenCalledWith('o2', {
      expenseTypeId: 'm2',
      name: 'Motoboy 2',
      feeAppliedCents: 0,
    });
    expect(incrementFeeMock).not.toHaveBeenCalled();
  });

  it('ao tentar concluir delivery em preparo aplica saiu para entrega sem opção de concluir direto', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    const completeButtons = screen.getAllByRole('button', { name: 'Concluir' });
    await user.click(completeButtons[1]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Concluir Direto/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Marcar Saiu para Entrega/i }));
    expect(updateOrderStatus).toHaveBeenCalledWith('o2', 'saiu_para_entrega', {
      expenseTypeId: 'm1',
      name: 'Motoboy 1',
      feeAppliedCents: 700,
    });
  });

  it('exibe pedidos/concluídos e seus valores na ordem e deduz taxa do motoboy ao cancelar e excluir', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 700, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([
        { ...SAMPLE_ORDER, id: 'o-done', status: 'concluido', totalCents: 1300 },
        {
          ...SAMPLE_ORDER,
          id: 'o-out',
          orderNumber: '2040-00',
          status: 'saiu_para_entrega',
          fulfillmentType: 'delivery',
          deliveryFeeCents: 700,
          totalCents: 2700,
          motoboyExpenseTypeId: 'm1',
          motoboyName: 'Motoboy 1',
          motoboyFeeAppliedCents: 700,
        },
      ]);
      return vi.fn();
    });
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByText('2/1')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*40,00\s*\/\s*R\$\s*13,00/)).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancelar' });
    await user.click(cancelButtons[0]);
    expect(updateOrderStatus).toHaveBeenCalledWith('o-out', 'cancelado', null);
    expect(adjustFeeMock).toHaveBeenCalledWith('d1', -700);

    adjustFeeMock.mockClear();
    await user.click(screen.getByRole('button', { name: /Excluir pedido #2040-00/i }));
    await user.click(screen.getByRole('button', { name: 'Excluir pedido' }));
    expect(deleteOrderMock).toHaveBeenCalledWith('o-out');
    expect(adjustFeeMock).toHaveBeenCalledWith('d1', -700);
  });
});
