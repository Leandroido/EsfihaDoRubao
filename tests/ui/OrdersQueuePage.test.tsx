import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Order } from '@/src/types/order';

const {
  updateOrderStatusMock,
  assignOrderMotoboyMock,
  deleteOrderMock,
  createDailyStaffMock,
  fetchLatestDailyStaffBeforeMock,
  openOperationalShiftMock,
  closeOperationalShiftMock,
} = vi.hoisted(() => ({
  updateOrderStatusMock: vi.fn(async () => undefined),
  assignOrderMotoboyMock: vi.fn(async () => undefined),
  deleteOrderMock: vi.fn(async () => undefined),
  createDailyStaffMock: vi.fn(async () => 'ds-new'),
  fetchLatestDailyStaffBeforeMock: vi.fn(async (): Promise<{ dateIso: string; entries: unknown[] } | null> => null),
  openOperationalShiftMock: vi.fn(async () => undefined),
  closeOperationalShiftMock: vi.fn(async () => undefined),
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
  updateOrderStatus: updateOrderStatusMock,
  assignOrderMotoboy: assignOrderMotoboyMock,
  deleteOrder: deleteOrderMock,
}));

import { OrdersQueuePage } from '@/src/pages/OrdersQueuePage';
import type { DailyStaffEntry, StaffMember } from '@/src/types/staff';
import type { StoreSettings } from '@/src/types/settings';

const dailyMotoboysState: { items: DailyStaffEntry[] } = { items: [] };
const dailyEsfiheirosState: { items: DailyStaffEntry[] } = { items: [] };
const dailyStaffState: { items: DailyStaffEntry[] } = { items: [] };
const staffMembersState: { items: StaffMember[] } = { items: [] };

vi.mock('@/src/services/staffMemberService', () => ({
  subscribeStaffMembers: vi.fn((onData: (items: StaffMember[]) => void) => {
    onData(staffMembersState.items);
    return vi.fn();
  }),
  createStaffMember: vi.fn(),
  updateStaffMember: vi.fn(),
  deleteStaffMember: vi.fn(),
}));

vi.mock('@/src/services/dailyStaffService', () => ({
  subscribeDailyStaffByDate: vi.fn((_d: string, onData: (items: DailyStaffEntry[]) => void) => {
    onData(dailyStaffState.items);
    return vi.fn();
  }),
  createDailyStaff: createDailyStaffMock,
  updateDailyStaff: vi.fn(),
  deleteDailyStaff: vi.fn(),
}));

vi.mock('@/src/services/dailyStaffOps', () => ({
  fetchLatestDailyStaffBefore: fetchLatestDailyStaffBeforeMock,
  subscribeDailyMotoboysByDate: vi.fn((_d: string, onData: (items: DailyStaffEntry[]) => void) => {
    onData(dailyMotoboysState.items);
    return vi.fn();
  }),
  subscribeDailyEsfiheirosByDate: vi.fn((_d: string, onData: (items: DailyStaffEntry[]) => void) => {
    onData(dailyEsfiheirosState.items);
    return vi.fn();
  }),
}));

vi.mock('@/src/services/storeSettingsService', () => ({
  subscribeStoreSettings: vi.fn(() => vi.fn()),
  saveStoreSettings: vi.fn(async () => undefined),
  openOperationalShift: openOperationalShiftMock,
  closeOperationalShift: closeOperationalShiftMock,
}));

const OPEN_SHIFT_SETTINGS: StoreSettings = {
  pixKey: '', pixMerchantName: '', pixMerchantCity: '',
  activeOperationDate: '2026-12-31', shiftStatus: 'open',
  shiftOpenedAt: '2026-12-31T17:00:00.000Z', updatedBy: 'u1', updatedAt: '2026-12-31T17:00:00.000Z',
};

describe('OrdersQueuePage', () => {
  beforeEach(() => {
    dailyMotoboysState.items = [];
    dailyEsfiheirosState.items = [];
    dailyStaffState.items = [];
    staffMembersState.items = [];
  });

  it('permite que admin abra confirmação e exclua o pedido', async () => {
    dailyMotoboysState.items = [];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByText('Lucro bruto')).toBeInTheDocument();
    expect(screen.getByText('Equipe')).toBeInTheDocument();
    expect(screen.getByText('Lucro líquido')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Incluir equipe' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir Serviço' })).toBeInTheDocument();
    expect(screen.getByLabelText('Resumo financeiro do dia')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar equipe do dia' })).toBeInTheDocument();
    expect(screen.queryByText('Equipe:')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Excluir pedido #2015-00/i }));
    expect(screen.getByRole('dialog', { name: /Excluir pedido #2015-00/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir pedido' }));
    expect(deleteOrderMock).toHaveBeenCalledWith('o1');
  });

  it('abre o modal de abertura de serviço e a tela de equipe no ícone de editar equipe', async () => {
    dailyMotoboysState.items = [];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Abrir Serviço' }));
    expect(screen.getByRole('dialog', { name: 'Abrir Serviço' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog', { name: 'Abrir Serviço' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar equipe do dia' }));
    expect(screen.getByRole('dialog', { name: /Equipe do dia/i })).toBeInTheDocument();
  });

  it('oculta botão de exclusão, Abrir Serviço e faixa de lucro para atendente e exibe aviso de serviço fechado', () => {
    dailyMotoboysState.items = [];
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Excluir pedido/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Serviço' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar equipe do dia' })).not.toBeInTheDocument();
    expect(screen.queryByText('Lucro bruto')).not.toBeInTheDocument();
    expect(screen.queryByText('Lucro líquido')).not.toBeInTheDocument();
    expect(screen.getByText('Serviço fechado. Aguarde o administrador abrir o turno do dia.')).toBeInTheDocument();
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

    expect(screen.getByRole('group', { name: 'Painel de pedidos do dia' })).toBeInTheDocument();
    expect(screen.getByLabelText('Total: 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Concluídos: 0')).toBeInTheDocument();
    expect(screen.queryByText(/Pedidos\/Concluídos:/i)).not.toBeInTheDocument();
    expect(screen.getByText('Sem taxas:')).toBeInTheDocument();
    expect(screen.getByText('R$ 33,00')).toBeInTheDocument();
    expect(screen.getByLabelText('Tempo estimado de preparo da fila: 27 min')).toHaveTextContent('27 min');
    expect(screen.getByLabelText('Bancada: 1 esfiheiro')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pessoas na bancada/i })).not.toBeInTheDocument();

    const feesBtn = screen.getByRole('button', { name: /Taxas \(0 motoboys\):.*7,00/i });
    expect(feesBtn.nextElementSibling).toHaveTextContent(/Total vendido:.*R\$\s*40,00/i);
    expect(screen.getByLabelText(/Total vendido:\s*R\$\s*40,00/i)).toBeInTheDocument();
    await user.click(feesBtn);

    expect(onOpenFeesReport).toHaveBeenCalledTimes(1);
    const payload = onOpenFeesReport.mock.calls[0][0];
    expect(payload.totalFeesCents).toBe(700);
    expect(payload.orders).toHaveLength(1);
    expect(payload.orders[0].id).toBe('o2');
  });

  it('atendente seleciona automaticamente único motoboy do dia ao sair para entrega', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Saiu para entrega' }));

    expect(updateOrderStatusMock).toHaveBeenCalledWith(
      'o2',
      'saiu_para_entrega',
      { expenseTypeId: 'm1', name: 'Motoboy 1' },
      expect.objectContaining({ id: 'o2' }),
    );
    expect(await screen.findByText(/saiu com Motoboy 1/i)).toBeInTheDocument();
  });

  it('atendente abre modal para escolher motoboy quando há mais de um no dia', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd2', operationDate: '2026-12-27', staffMemberId: 'm2', staffName: 'Motoboy 2', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Saiu para entrega' }));
    expect(screen.getByRole('dialog', { name: /Selecionar motoboy/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Motoboy 2/i }));
    expect(updateOrderStatusMock).toHaveBeenCalledWith(
      'o2',
      'saiu_para_entrega',
      { expenseTypeId: 'm2', name: 'Motoboy 2' },
      expect.objectContaining({ id: 'o2' }),
    );
  });

  it('soma valores vendidos sem taxas considerando desconto para fechar com Taxas', async () => {
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([{ ...SAMPLE_ORDER, fulfillmentType: 'delivery', subtotalCents: 3000, deliveryFeeCents: 700, discountCents: 500, totalCents: 3200 }]);
      return vi.fn();
    });
    render(<OrdersQueuePage ownerId="u1" storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.getByText('Sem taxas:')).toBeInTheDocument();
    expect(screen.getByText('R$ 25,00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Taxas \(0 motoboys\):\s*R\$\s*7,00/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Total vendido:\s*R\$\s*32,00/i)).toBeInTheDocument();
    expect(screen.queryByText('Descontos:')).not.toBeInTheDocument();
  });

  it('permite selecionar motoboy diretamente na fila de pedidos', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 0, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd2', operationDate: '2026-12-27', staffMemberId: 'm2', staffName: 'Motoboy 2', staffRole: 'motoboy', dailyRateCents: 700, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /Selecionar motoboy do pedido #2030-00/i }));
    expect(screen.getByRole('dialog', { name: /Selecionar motoboy/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Motoboy 2/i }));
    expect(assignOrderMotoboyMock).toHaveBeenCalledWith(
      'o2',
      { expenseTypeId: 'm2', name: 'Motoboy 2' },
    );
  });

  it('ao tentar concluir delivery em preparo aplica saiu para entrega sem opção de concluir direto', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-27', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    const completeButtons = screen.getAllByRole('button', { name: 'Concluir' });
    await user.click(completeButtons[1]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Concluir Direto/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Marcar Saiu para Entrega/i }));
    expect(updateOrderStatusMock).toHaveBeenCalledWith(
      'o2',
      'saiu_para_entrega',
      { expenseTypeId: 'm1', name: 'Motoboy 1' },
      expect.objectContaining({ id: 'o2' }),
    );
  });

  it('exibe pedidos/concluídos e limpa vínculo do motoboy ao cancelar ou excluir pedido', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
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
        },
      ]);
      return vi.fn();
    });
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByLabelText('Total: 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Concluídos: 1')).toBeInTheDocument();
    expect(screen.queryByText(/R\$\s*40,00\s*\/\s*R\$\s*13,00/)).not.toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancelar' });
    await user.click(cancelButtons[0]);
    expect(updateOrderStatusMock).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /Confirmar cancelamento do pedido/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(updateOrderStatusMock).not.toHaveBeenCalled();

    await user.click(cancelButtons[0]);
    await user.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));
    expect(updateOrderStatusMock).toHaveBeenCalledWith('o-out', 'cancelado', null, expect.objectContaining({ id: 'o-out' }));

    deleteOrderMock.mockClear();
    await user.click(screen.getByRole('button', { name: /Excluir pedido #2040-00/i }));
    await user.click(screen.getByRole('button', { name: 'Excluir pedido' }));
    expect(deleteOrderMock).toHaveBeenCalledWith('o-out');
  });

  it('mostra alerta quando não há motoboys no dia e exige confirmação ao reabrir pedido a prazo quitado', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [];
    const onEditOrder = vi.fn();
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([
        {
          ...SAMPLE_ORDER,
          id: 'o-credit',
          orderNumber: '005',
          status: 'concluido',
          fulfillmentType: 'delivery',
          deliveryFeeCents: 500,
          totalCents: 1800,
          paymentMethod: 'a_prazo',
          creditPaid: true,
        },
      ]);
      return vi.fn();
    });

    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} onEditOrder={onEditOrder} />);

    expect(screen.getByText(/Nenhum motoboy lançado para este dia/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lançar motoboys' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reabrir e editar' }));
    expect(onEditOrder).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /Reabrir pedido #005/i })).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Reabrir e editar' })[1]);
    expect(onEditOrder).toHaveBeenCalledTimes(1);
  });

  // =========================================================================
  // Fluxos Consolidados do Card de Pedidos (OrderCard)
  // =========================================================================

  it('aciona reimpressão de pedido ao clicar no botão de reimprimir', async () => {
    dailyMotoboysState.items = [];
    const onPrintOrder = vi.fn();
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" storeSettings={null} onPrintOrder={onPrintOrder} />);

    await user.click(screen.getByRole('button', { name: /Reimprimir pedido #2015-00/i }));
    expect(onPrintOrder).toHaveBeenCalledWith(SAMPLE_ORDER);
  });

  it('copia resumo para WhatsApp, chave PIX e rota apenas Google Maps (sem Waze) no clipboard a partir do card', async () => {
    dailyMotoboysState.items = [];
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    const settings = {
      pixKey: '12345678900',
      pixMerchantName: 'Esfiha do Rubao',
      pixMerchantCity: 'Caraguatatuba',
      updatedBy: 'u1',
      updatedAt: '2026-12-21T00:00:00.000Z',
    };

    render(<OrdersQueuePage ownerId="u1" storeSettings={settings} onPrintOrder={vi.fn()} />);

    const copyButtons = screen.getAllByRole('button', { name: /Copiar resumo do pedido/i });
    await user.click(copyButtons[1]); // Delivery order (o2)
    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0][0] as string;
    expect(copiedText).toContain('Obrigado pelo seu pedido');
    expect(copiedText).toContain('2x Esfiha Carne');
    expect(copiedText).toContain('Pix');
    expect(copiedText).not.toContain('*');
    expect(copiedText).not.toContain('12345678900');

    await user.click(screen.getAllByRole('button', { name: /Copiar chave PIX/i })[0]);
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(writeText).toHaveBeenNthCalledWith(2, '12345678900');

    await user.click(screen.getAllByRole('button', { name: /Copiar link Google Maps/i })[0]);
    expect(writeText).toHaveBeenCalledTimes(3);
    const routeText = writeText.mock.calls[2][0] as string;
    expect(routeText).toContain('Av. Brasil, 100 - Centro');
    expect(routeText).toContain('https://www.google.com/maps/search/?api=1&query=');
    expect(routeText).not.toMatch(/waze/i);
  });

  it('exibe Retirada no balcão e oculta opções de rota e entrega em pedidos de retirada', () => {
    dailyMotoboysState.items = [];
    render(<OrdersQueuePage ownerId="u1" storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByText('Retirada no balcão')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Abrir no Maps/i })).not.toBeInTheDocument();
  });

  it('exibe selos 99 e iFood na fila e mostra total bruto do app sem deduzir entrega', async () => {
    dailyMotoboysState.items = [];
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([
        { ...SAMPLE_ORDER, id: 'o-99', channel: '99', totalCents: 1400, appNetProfitCents: 2000, deliveryFeeCents: 600 },
        { ...SAMPLE_ORDER, id: 'o-ifood', channel: 'ifood', totalCents: 1800, appNetProfitCents: 2200 },
      ]);
      return vi.fn();
    });

    render(<OrdersQueuePage ownerId="u1" storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.getByText('99', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('iFood', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s*20,00$/)).toBeInTheDocument();
  });

  it('permite editar pedido em preparo e reabrir pedido concluído chamando onEditOrder', async () => {
    dailyMotoboysState.items = [];
    const onEditOrder = vi.fn();
    const user = userEvent.setup();

    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} onEditOrder={onEditOrder} />);

    const editButtons = screen.getAllByRole('button', { name: 'Editar' });
    await user.click(editButtons[0]);
    expect(onEditOrder).toHaveBeenCalledWith(SAMPLE_ORDER);
  });

  it('exibe indicador de tempo de espera no topo direito e colore borda do card de acordo com a urgência', () => {
    vi.useFakeTimers();
    const fakeNow = new Date('2026-12-21T23:35:00.000Z').getTime(); // 20 min após SAMPLE_ORDER (23:15)
    vi.setSystemTime(fakeNow);

    const { container } = render(<OrdersQueuePage ownerId="u1" storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByLabelText(/Tempo de espera: 20 min/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Verde (até 30 min): 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Amarelo (31 a 60 min): 0')).toBeInTheDocument();
    expect(screen.getByLabelText('Vermelho (mais de 1h): 0')).toBeInTheDocument();
    expect(screen.getByText('≤30m')).toBeInTheDocument();
    expect(screen.getByText('31–60m')).toBeInTheDocument();
    expect(screen.getByText('>1h')).toBeInTheDocument();
    expect(screen.getByText('OK')).toBeInTheDocument();
    const cards = container.querySelectorAll('article');
    expect(cards[0]).toHaveClass('border-2', 'border-emerald-500');

    vi.useRealTimers();
  });

  it('congela o tempo de espera em completedAt mesmo se updatedAt for alterado depois', async () => {
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([
        {
          ...SAMPLE_ORDER,
          id: 'o-frozen',
          status: 'concluido',
          createdAt: '2026-12-21T22:00:00.000Z',
          completedAt: '2026-12-21T22:15:00.000Z',
          updatedAt: '2026-12-21T23:30:00.000Z',
        },
      ]);
      return vi.fn();
    });

    render(<OrdersQueuePage ownerId="u1" storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.getByLabelText(/Tempo de espera: 15 min \(concluído\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Tempo estimado de preparo da fila: 0 min')).toHaveTextContent('0 min');
  });

  // =========================================================================
  // Fluxos Consolidados do Modal de Motoboy (SelectMotoboyModal)
  // =========================================================================

  it('permite desvincular motoboy já atribuído sem alterar escala da equipe do dia', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([
        {
          ...SAMPLE_ORDER,
          id: 'o-assigned',
          fulfillmentType: 'delivery',
          deliveryFeeCents: 700,
          motoboyExpenseTypeId: 'm1',
          motoboyName: 'Motoboy 1',
        },
      ]);
      return vi.fn();
    });

    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /Trocar motoboy/i }));
    expect(screen.getByText(/não é alterada automaticamente/i)).toBeInTheDocument();
    expect(screen.getByText('Atual')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Remover vínculo/i }));
    expect(assignOrderMotoboyMock).toHaveBeenCalledWith('o-assigned', null);
  });

  it('permite desfazer saiu para entrega após confirmação, limpando o motoboy vinculado', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([
        SAMPLE_ORDER,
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
        },
      ]);
      return vi.fn();
    });

    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    const undoButtons = screen.getAllByRole('button', { name: 'Desfazer saída' });
    expect(undoButtons).toHaveLength(1);

    await user.click(undoButtons[0]);
    expect(updateOrderStatusMock).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /Confirmar desfazer saiu para entrega/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(updateOrderStatusMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Desfazer saída' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar desfazer' }));
    expect(updateOrderStatusMock).toHaveBeenCalledWith('o-out', 'em_preparo', null, expect.objectContaining({ id: 'o-out' }));
    expect(await screen.findByText(/voltou para em preparo e motoboy removido/i)).toBeInTheDocument();
  });

  it('abre modal da rota do motoboy com reordenação ↑/↓ persistida na sessão e cópia para WhatsApp', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Lucas', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
      onData([
        {
          ...SAMPLE_ORDER,
          id: 'r-preparo',
          orderNumber: '009',
          status: 'em_preparo',
          fulfillmentType: 'delivery',
          address: { street: 'Rua Prep', number: '1', neighborhood: 'Bairro Norte', complement: '' },
          deliveryFeeCents: 700,
          totalCents: 2000,
          motoboyExpenseTypeId: 'm1',
          motoboyName: 'Lucas',
        },
        {
          ...SAMPLE_ORDER,
          id: 'r-norte',
          orderNumber: '010',
          status: 'saiu_para_entrega',
          fulfillmentType: 'delivery',
          paymentMethod: 'dinheiro',
          changeForCents: 5000,
          changeDueCents: 3000,
          notes: 'Interfone 2',
          address: { street: 'Rua A', number: '10', neighborhood: 'Bairro Norte', complement: 'Bloco B' },
          deliveryFeeCents: 700,
          totalCents: 2000,
          motoboyExpenseTypeId: 'm1',
          motoboyName: 'Lucas',
        },
        {
          ...SAMPLE_ORDER,
          id: 'r-sul',
          orderNumber: '011',
          status: 'saiu_para_entrega',
          fulfillmentType: 'delivery',
          paymentMethod: 'pix',
          address: { street: 'Av. Sul', number: '99', neighborhood: 'Bairro Sul', complement: '' },
          deliveryFeeCents: 900,
          totalCents: 2200,
          motoboyExpenseTypeId: 'm1',
          motoboyName: 'Lucas',
        },
      ]);
      return vi.fn();
    });
    const zones = [
      { id: 'z1', neighborhood: 'Bairro Norte', feeCents: 700, estimatedDeliveryMinutes: 12, region: 'norte' as const, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z2', neighborhood: 'Bairro Sul', feeCents: 900, estimatedDeliveryMinutes: 20, region: 'sul' as const, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const settings = {
      pixKey: '', pixMerchantName: '', pixMerchantCity: '', storeAddress: 'Rua Loja, 1 - Centro',
      updatedBy: 'u1', updatedAt: '2026-12-21T00:00:00.000Z',
    };
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} zones={zones} storeSettings={settings} onPrintOrder={vi.fn()} />);

    const routeBtn = screen.getByRole('button', { name: /Rota Lucas \(2 • ~32 min\)/i });
    expect(routeBtn).toBeInTheDocument();
    expect(screen.getByLabelText('Regiões opostas')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Abrir no Google Maps/i })).not.toBeInTheDocument();
    expect(writeText).not.toHaveBeenCalled();

    await user.click(routeBtn);
    const modal = screen.getByRole('dialog', { name: 'Rota de Lucas' });
    expect(modal).toBeInTheDocument();
    expect(modal).toHaveTextContent('Atenção: há entregas em regiões opostas na mesma saída.');
    let stops = modal.querySelectorAll('ol li');
    expect(stops).toHaveLength(2);
    expect(stops[0]).toHaveTextContent('1. #010');
    expect(stops[1]).toHaveTextContent('2. #011');
    expect(modal).not.toHaveTextContent('#009');
    expect(modal).toHaveTextContent(/Pagamento: Pix — Cobrar R\$\s*22,00/);

    await user.click(screen.getByRole('button', { name: 'Mover pedido #011 para cima' }));
    stops = modal.querySelectorAll('ol li');
    expect(stops[0]).toHaveTextContent('1. #011');
    expect(stops[1]).toHaveTextContent('2. #010');

    await user.click(screen.getAllByRole('button', { name: 'Fechar' })[0]);
    expect(screen.queryByRole('dialog', { name: 'Rota de Lucas' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Rota Lucas \(2 • ~32 min\)/i }));
    const reopened = screen.getByRole('dialog', { name: 'Rota de Lucas' });
    stops = reopened.querySelectorAll('ol li');
    expect(stops[0]).toHaveTextContent('1. #011');
    expect(stops[1]).toHaveTextContent('2. #010');

    await user.click(screen.getByRole('button', { name: 'Copiar rota para WhatsApp' }));
    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toContain('Rota de entregas (~32 min · atenção: regiões opostas na mesma saída):');
    expect(copied.indexOf('Mapa: https://www.google.com/maps/dir/')).toBeLessThan(copied.indexOf('1. #011'));
    expect(copied.indexOf('Av.%20Sul')).toBeLessThan(copied.indexOf('Rua%20A'));
    expect(copied.indexOf('1. #011')).toBeLessThan(copied.indexOf('2. #010'));
    expect(copied).toContain('------------------------------');
    expect(copied).toContain('Endereço: Rua A, 10 - Bairro Norte, Caraguatatuba - SP (Bloco B)\nGoogle Maps: https://www.google.com/maps/search/?api=1&query=');
    expect(copied).toContain('Obs: Interfone 2');
    expect(copied).toMatch(/Pagamento: Dinheiro — Cobrar R\$\s*20,00 \(Troco p\/ R\$\s*50,00 -> levar R\$\s*30,00\)/);
    expect(copied).toMatch(/Pagamento: Pix — Cobrar R\$\s*22,00/);
    expect(copied).not.toContain('#009');
    expect(await screen.findByRole('button', { name: 'Copiado!' })).toBeInTheDocument();
  });

  it('contabiliza pedidos prontos no topo, exibe selo Pronto e mostrador 12m / ~35m no card', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [];
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-21T23:27:00.000Z'));

    try {
      vi.mocked(await import('@/src/services/orderService')).subscribeOrdersByDate.mockImplementationOnce((_o, _d, onData) => {
        onData([
          {
            ...SAMPLE_ORDER,
            id: 'o-prep',
            orderNumber: '001',
            status: 'em_preparo',
            createdAt: '2026-12-21T23:15:00.000Z',
            estimatedTotalMinutes: 35,
          },
          {
            ...SAMPLE_ORDER,
            id: 'o-ready',
            orderNumber: '002',
            status: 'pronto',
            createdAt: '2026-12-21T23:15:00.000Z',
            estimatedTotalMinutes: 35,
          },
        ]);
        return vi.fn();
      });

      render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

      expect(screen.getByLabelText('Total: 2')).toBeInTheDocument();
      const readyCounter = screen.getByLabelText('Pedidos prontos: 1');
      expect(readyCounter).toHaveAttribute('title', 'Pedidos prontos');
      expect(readyCounter).toHaveTextContent('1');
      expect(screen.queryByText('Prontos')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Tempo estimado de preparo da fila: 27 min')).toHaveTextContent('27 min');
      expect(screen.getByRole('button', { name: 'Pronto (1)' })).toBeInTheDocument();
      expect(screen.getAllByText('12m / ~35m')).toHaveLength(2);
      expect(screen.getByText('Pronto')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Pedido pronto' }));
    expect(updateOrderStatusMock).toHaveBeenCalledWith('o-prep', 'pronto', undefined, expect.objectContaining({ id: 'o-prep' }));

    await user.click(screen.getByRole('button', { name: 'Desfazer pronto' }));
    expect(updateOrderStatusMock).toHaveBeenCalledWith('o-ready', 'em_preparo', undefined, expect.objectContaining({ id: 'o-ready' }));
  });

  it('ao sair para entrega a partir de pronto seleciona único motoboy automaticamente ou abre modal quando há 2+', async () => {
    vi.clearAllMocks();
    const orderService = await import('@/src/services/orderService');
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    vi.mocked(orderService.subscribeOrdersByDate).mockImplementationOnce((_o, _d, onData) => {
      onData([
        {
          ...SAMPLE_ORDER,
          id: 'o-ready-1',
          orderNumber: '015',
          status: 'pronto',
          fulfillmentType: 'delivery',
          address: { street: 'Av. Brasil', number: '100', neighborhood: 'Centro', complement: '' },
        },
      ]);
      return vi.fn();
    });

    const user = userEvent.setup();
    const firstRender = render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Saiu para entrega' }));
    expect(screen.queryByRole('dialog', { name: /Selecionar motoboy/i })).not.toBeInTheDocument();
    expect(updateOrderStatusMock).toHaveBeenCalledWith(
      'o-ready-1',
      'saiu_para_entrega',
      { expenseTypeId: 'm1', name: 'Motoboy 1' },
      expect.objectContaining({ id: 'o-ready-1' }),
    );
    firstRender.unmount();

    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd2', operationDate: '2026-12-21', staffMemberId: 'm2', staffName: 'Motoboy 2', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    vi.mocked(orderService.subscribeOrdersByDate).mockImplementationOnce((_o, _d, onData) => {
      onData([
        {
          ...SAMPLE_ORDER,
          id: 'o-ready-2',
          orderNumber: '016',
          status: 'pronto',
          fulfillmentType: 'delivery',
          address: { street: 'Av. Brasil', number: '200', neighborhood: 'Centro', complement: '' },
        },
      ]);
      return vi.fn();
    });

    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Saiu para entrega' }));
    expect(screen.getByRole('dialog', { name: /Selecionar motoboy/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Motoboy 2/i }));
    expect(updateOrderStatusMock).toHaveBeenCalledWith(
      'o-ready-2',
      'saiu_para_entrega',
      { expenseTypeId: 'm2', name: 'Motoboy 2' },
      expect.objectContaining({ id: 'o-ready-2' }),
    );
  });

  it('abre serviço escolhendo data, copiando equipe do último turno e salvando dailyStaff', async () => {
    vi.clearAllMocks();
    staffMembersState.items = [
      { id: 'sm1', name: 'Carlos', role: 'esfiheiro', defaultDailyRateCents: 12000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    fetchLatestDailyStaffBeforeMock.mockResolvedValueOnce({
      dateIso: '2026-12-30',
      entries: [
        { id: 'old1', operationDate: '2026-12-30', staffMemberId: 'sm1', staffName: 'Carlos', staffRole: 'esfiheiro', dailyRateCents: 13000, notes: 'Forno', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      ],
    });
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin storeSettings={null} onPrintOrder={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Abrir Serviço' }));
    const dateInput = screen.getByLabelText(/Data do Turno/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2026-12-31');
    await user.click(screen.getByRole('button', { name: /Copiar equipe do último turno/i }));
    expect(await screen.findByText('Carlos')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar abertura' }));
    expect(openOperationalShiftMock).toHaveBeenCalledWith('2026-12-31', 'u1');
    expect(createDailyStaffMock).toHaveBeenCalledWith('u1', {
      operationDate: '2026-12-31', staffMemberId: 'sm1', staffName: 'Carlos',
      staffRole: 'esfiheiro', dailyRateCents: 13000, notes: 'Forno',
    });
    staffMembersState.items = [];
  });

  it('usa activeOperationDate na fila/taxas, mostra turno ativo e alerta pedidos abertos ao encerrar serviço', async () => {
    vi.clearAllMocks();
    const onOpenFeesReport = vi.fn();
    const user = userEvent.setup();
    render(
      <OrdersQueuePage
        ownerId="u1" isAdmin storeSettings={OPEN_SHIFT_SETTINGS}
        onPrintOrder={vi.fn()} onOpenFeesReport={onOpenFeesReport}
      />,
    );

    expect(screen.getByText('Turno: 31/12/2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir Serviço' })).not.toBeInTheDocument();
    const orderService = await import('@/src/services/orderService');
    const dailyStaffService = await import('@/src/services/dailyStaffService');
    const dailyStaffOps = await import('@/src/services/dailyStaffOps');
    expect(orderService.subscribeOrdersByDate).toHaveBeenCalledWith('u1', '2026-12-31', expect.any(Function), expect.any(Function));
    expect(dailyStaffService.subscribeDailyStaffByDate).toHaveBeenCalledWith('2026-12-31', expect.any(Function), expect.any(Function), true);
    expect(dailyStaffOps.subscribeDailyMotoboysByDate).toHaveBeenCalledWith('2026-12-31', expect.any(Function), expect.any(Function));

    await user.click(screen.getByRole('button', { name: /Taxas \(0 motoboys\):/i }));
    expect(onOpenFeesReport).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-31' }));

    await user.click(screen.getByRole('button', { name: 'Encerrar Serviço' }));
    const dialog = screen.getByRole('dialog', { name: 'Confirmar encerramento de serviço' });
    expect(dialog).toHaveTextContent(/2 pedidos em aberto/i);
    await user.click(screen.getByRole('button', { name: 'Confirmar encerramento' }));
    expect(closeOperationalShiftMock).toHaveBeenCalledWith('u1');
  });

  it('exibe contagem de motoboys ativos no botão Taxas, recalcula bancada apenas com esfiheiros ativos e despacha sem motoboy', async () => {
    vi.clearAllMocks();
    dailyMotoboysState.items = [
      { id: 'd1', operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Motoboy 1', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd2', operationDate: '2026-12-21', staffMemberId: 'm2', staffName: 'Motoboy 2', staffRole: 'motoboy', dailyRateCents: 8000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'd3', operationDate: '2026-12-21', staffMemberId: 'm3', staffName: 'Motoboy Inativo', staffRole: 'motoboy', dailyRateCents: 4000, notes: 'Saiu cedo', active: false, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    dailyEsfiheirosState.items = [
      { id: 'e1', operationDate: '2026-12-21', staffMemberId: 's1', staffName: 'Esf 1', staffRole: 'esfiheiro', dailyRateCents: 10000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'e2', operationDate: '2026-12-21', staffMemberId: 's2', staffName: 'Esf 2', staffRole: 'esfiheiro', dailyRateCents: 10000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'e3', operationDate: '2026-12-21', staffMemberId: 's3', staffName: 'Esf Inativo', staffRole: 'esfiheiro', dailyRateCents: 5000, notes: '', active: false, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    const first = render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Taxas \(2 motoboys\):/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Bancada: 2 esfiheiros')).toBeInTheDocument();
    expect(screen.getByLabelText('Tempo estimado de preparo da fila: 19 min')).toHaveTextContent('19 min');
    first.unmount();

    dailyMotoboysState.items = [];
    dailyEsfiheirosState.items = [];
    const user = userEvent.setup();
    render(<OrdersQueuePage ownerId="u1" isAdmin={false} storeSettings={null} onPrintOrder={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Taxas \(0 motoboys\):/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Saiu para entrega' }));
    expect(screen.getByRole('dialog', { name: /Selecionar motoboy/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Despachar sem motoboy' }));

    expect(updateOrderStatusMock).toHaveBeenCalledWith(
      'o2',
      'saiu_para_entrega',
      null,
      expect.objectContaining({ id: 'o2' }),
    );
    expect(await screen.findByText(/saiu para entrega sem motoboy/i)).toBeInTheDocument();
  });
});
