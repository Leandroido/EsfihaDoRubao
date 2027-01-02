import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';

const { fetchMock, fetchCreditMock, settleCreditMock, fetchStaffMock, listCustomersMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  fetchCreditMock: vi.fn(),
  settleCreditMock: vi.fn(),
  fetchStaffMock: vi.fn(),
  listCustomersMock: vi.fn(),
}));

vi.mock('@/src/services/orderReportService', () => ({
  fetchOrdersByDateRange: fetchMock,
  fetchCreditOrders: fetchCreditMock,
}));

vi.mock('@/src/services/orderService', () => ({
  settleCreditOrder: settleCreditMock,
}));

vi.mock('@/src/services/dailyStaffService', () => ({
  fetchDailyStaffByRange: fetchStaffMock,
}));

vi.mock('@/src/services/customerService', () => ({
  listCustomers: listCustomersMock,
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
    fetchStaffMock.mockReset();
    listCustomersMock.mockReset();
    fetchMock.mockResolvedValue({ orders: ORDERS, truncated: false });
    fetchCreditMock.mockResolvedValue({ orders: CREDIT_ORDERS, truncated: false });
    settleCreditMock.mockResolvedValue(undefined);
    fetchStaffMock.mockResolvedValue([]);
    listCustomersMock.mockResolvedValue([]);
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

  it('exibe tempo médio de preparo e entrega com pedidos registrados e traço quando não há registros', async () => {
    fetchMock.mockResolvedValueOnce({
      orders: [
        {
          ...ORDERS[0],
          createdAt: '2026-12-21T19:00:00.000Z',
          readyAt: '2026-12-21T19:18:00.000Z',
          dispatchedAt: '2026-12-21T19:20:00.000Z',
          deliveredAt: '2026-12-21T19:34:00.000Z',
        },
        {
          ...ORDERS[0],
          id: 'o2',
          createdAt: '2026-12-21T20:00:00.000Z',
          readyAt: '2026-12-21T20:22:00.000Z',
          dispatchedAt: '2026-12-21T20:25:00.000Z',
          deliveredAt: '2026-12-21T20:45:00.000Z',
        },
      ],
      truncated: false,
    });
    const { unmount } = render(<ReportsPage ownerId="u1" products={PRODUCTS} />);
    await waitFor(() => expect(screen.getByText('Tempo médio de preparo')).toBeInTheDocument());
    expect(screen.getByText('Tempo médio de entrega')).toBeInTheDocument();
    expect(screen.getByText('20 min')).toBeInTheDocument();
    expect(screen.getByText('17 min')).toBeInTheDocument();
    expect(screen.getByText('2 pedido(s) com registro')).toBeInTheDocument();
    expect(screen.getByText('2 entrega(s) com registro')).toBeInTheDocument();
    unmount();

    fetchMock.mockResolvedValueOnce({ orders: ORDERS, truncated: false });
    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);
    await waitFor(() => expect(screen.getAllByText('Sem registros no período')).toHaveLength(2));
  });

  it('exibe Custo com Equipe e Lucro líquido nos KPIs e tabela diária para admin', async () => {
    fetchStaffMock.mockResolvedValueOnce([
      {
        id: 'ds-1',
        operationDate: '2026-12-21',
        staffMemberId: 'st-1',
        staffName: 'Carlos',
        staffRole: 'motoboy',
        dailyRateCents: 500,
        notes: '',
        ownerId: 'u1',
        createdAt: '',
        updatedAt: '',
      },
    ]);

    render(<ReportsPage ownerId="u1" isAdmin products={PRODUCTS} />);

    await waitFor(() => expect(screen.getAllByText('Custo com Equipe').length).toBeGreaterThanOrEqual(2));
    expect(screen.getAllByText('Lucro líquido').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/R\$\s*5,00/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/R\$\s*7,00/).length).toBeGreaterThanOrEqual(2);
  });

  it('exibe Custo Ingredientes, Custo Embalagens, CMV total e Consumo de Embalagens no Período', async () => {
    fetchMock.mockResolvedValueOnce({
      orders: [
        {
          ...ORDERS[0],
          packagingCostCents: 200,
          packagingBreakdown: [
            { ruleId: 'pkg-m', category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 8, quantity: 2, unitCostCents: 100, totalCostCents: 200 },
          ],
        },
      ],
      truncated: false,
    });
    render(<ReportsPage ownerId="u1" isAdmin products={PRODUCTS} />);
    await waitFor(() => expect(screen.getByText('Custo Ingredientes')).toBeInTheDocument());
    expect(screen.getByText('Custo Embalagens')).toBeInTheDocument();
    expect(screen.getByText(/CMV total:\s*R\$\s*9,50/)).toBeInTheDocument();
    expect(screen.getByText('Consumo de Embalagens no Período')).toBeInTheDocument();
    expect(screen.getByText('Caixa M')).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s*10,00/).length).toBeGreaterThanOrEqual(2);
  });

  it('oculta aba Custo com equipe para não-admin e exibe detalhamento completo para admin', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ReportsPage ownerId="u1" products={PRODUCTS} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Custo com equipe' })).not.toBeInTheDocument();
    unmount();

    fetchMock.mockResolvedValueOnce({
      orders: [
        { ...ORDERS[0], id: 'o-m1', motoboyExpenseTypeId: 'st-m1', motoboyName: 'Carlos', deliveryFeeCents: 600, subtotalCents: 9400, totalCents: 10000 },
        { ...ORDERS[0], id: 'o-sem', motoboyExpenseTypeId: null, motoboyName: null, deliveryFeeCents: 400, subtotalCents: 9600, totalCents: 10000 },
      ],
      truncated: false,
    });
    fetchStaffMock.mockResolvedValueOnce([
      { id: 'ds-1', operationDate: '2026-12-21', staffMemberId: 'st-m1', staffName: 'Carlos', staffRole: 'motoboy', dailyRateCents: 5000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'ds-2', operationDate: '2026-12-22', staffMemberId: 'st-e1', staffName: 'Bia', staffRole: 'esfiheiro', dailyRateCents: 4000, notes: 'Saiu cedo', active: false, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ]);

    render(<ReportsPage ownerId="u1" isAdmin products={PRODUCTS} />);
    await waitFor(() => expect(fetchStaffMock).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Custo com equipe' }));

    expect(screen.getByText('Custo por função / cargo')).toBeInTheDocument();
    expect(screen.getByText('Detalhamento por pessoa e taxas de motoboy')).toBeInTheDocument();
    expect(screen.getByText('Carlos')).toBeInTheDocument();
    expect(screen.getByText('Bia')).toBeInTheDocument();
    expect(screen.getByText('1 saída ant.')).toBeInTheDocument();
    expect(screen.getByText('Sem motoboy')).toBeInTheDocument();
    expect(screen.getAllByText(/R\$\s*6,00/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/R\$\s*4,00/).length).toBeGreaterThanOrEqual(1);
  });

  it('exibe desempenho por canal e meios de pagamento usando appCustomerPaidCents em dinheiro no app', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce({
      orders: [
        { ...ORDERS[0], id: 'o-loja', channel: 'loja', subtotalCents: 3000, deliveryFeeCents: 500, discountCents: 500, totalCents: 3000, paymentMethod: 'pix' },
        { ...ORDERS[0], id: 'o-99', channel: '99', subtotalCents: 5000, deliveryFeeCents: 0, appNetProfitCents: 3600, discountCents: 1400, appCustomerPaidCents: 4200, totalCents: 3600, paymentMethod: 'dinheiro' },
        { ...ORDERS[0], id: 'o-ifood', channel: 'ifood', subtotalCents: 4000, deliveryFeeCents: 0, appNetProfitCents: 3200, discountCents: 800, totalCents: 3200, paymentMethod: 'ifood' },
      ],
      truncated: false,
    });

    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Canais e pagamentos' }));

    expect(screen.getByText('Desempenho por canal')).toBeInTheDocument();
    expect(screen.getByText('Por meio de pagamento')).toBeInTheDocument();
    expect(screen.getByText('Loja')).toBeInTheDocument();
    expect(screen.getAllByText('99').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('iFood').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/R\$\s*42,00/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*104,00/)).toBeInTheDocument();
  });

  it('exibe comparativo Delivery vs Retirada e ranking de bairros com região e tempo real vs cadastrado', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce({
      orders: [
        { ...ORDERS[0], id: 'o-b1', address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' }, deliveryFeeCents: 600, totalCents: 3600, dispatchedAt: '2026-12-21T19:20:00.000Z', deliveredAt: '2026-12-21T19:45:00.000Z' },
        { ...ORDERS[0], id: 'o-b2', fulfillmentType: 'retirada', deliveryFeeCents: 0, totalCents: 2000 },
      ],
      truncated: false,
    });
    const zones = [
      { id: 'z1', neighborhood: 'Centro', feeCents: 600, estimatedDeliveryMinutes: 15, region: 'centro' as const, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    render(<ReportsPage ownerId="u1" products={PRODUCTS} zones={zones} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Bairros e entregas' }));

    expect(screen.getByText('Delivery')).toBeInTheDocument();
    expect(screen.getByText('Retirada no Balcão')).toBeInTheDocument();
    expect(screen.getByText('Ranking de bairros')).toBeInTheDocument();
    expect(screen.getAllByText('Centro').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('25 min')).toBeInTheDocument();
    expect(screen.getByText('15 min')).toBeInTheDocument();
    expect(screen.getAllByText('50,0%')).toHaveLength(2);
  });

  it('exibe faixas de horário e dias da semana de pico com destaque de gargalo na bancada', async () => {
    const user = userEvent.setup();
    const created20 = new Date(2026, 11, 21, 20, 10).toISOString();
    const ready20 = new Date(2026, 11, 21, 20, 42).toISOString();
    const created18 = new Date(2026, 11, 21, 18, 15).toISOString();
    const ready18 = new Date(2026, 11, 21, 18, 28).toISOString();

    fetchMock.mockResolvedValueOnce({
      orders: [
        { ...ORDERS[0], id: 'o-h1', operationDate: '2026-12-21', createdAt: created18, readyAt: ready18 },
        { ...ORDERS[0], id: 'o-h2', operationDate: '2026-12-21', createdAt: created20, readyAt: ready20 },
      ],
      truncated: false,
    });

    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Horários de pico' }));

    expect(screen.getByText('Por faixa de horário')).toBeInTheDocument();
    expect(screen.getByText('Por dia da semana')).toBeInTheDocument();
    expect(screen.getByText('20h–21h')).toBeInTheDocument();
    expect(screen.getByText('Seg')).toBeInTheDocument();
    expect(screen.getByText('32 min')).toBeInTheDocument();
    expect(screen.getAllByText('Gargalo').length).toBeGreaterThanOrEqual(2);
  });

  it('exibe Curva ABC classificada por lucro bruto acumulado com badges A, B e C', async () => {
    const user = userEvent.setup();
    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Curva ABC' }));

    expect(screen.getByText('Curva ABC de produtos')).toBeInTheDocument();
    expect(screen.getByText('Base: Lucro bruto')).toBeInTheDocument();
    expect(screen.getByText('Esfiha Carne')).toBeInTheDocument();
    expect(screen.getByText('Guaraná Lata')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('C')).toBeInTheDocument();
    expect(screen.getByText('Sem custo')).toBeInTheDocument();
  });

  it('carrega Clientes (CRM) sob demanda e exibe VIPs e Clientes Sumidos com link WhatsApp', async () => {
    const user = userEvent.setup();
    listCustomersMock.mockResolvedValueOnce([
      {
        phoneKey: '12991112222', phone: '(12) 99111-2222', name: 'Maria Oliveira',
        address: { street: 'A', number: '1', neighborhood: 'Centro', complement: '' },
        deliveryFeeCents: 500, deliveryNotes: '', ownerId: 'u1', createdAt: '', updatedAt: '',
      },
    ]);
    fetchMock
      .mockResolvedValueOnce({ orders: ORDERS, truncated: false })
      .mockResolvedValueOnce({
        orders: [
          { ...ORDERS[0], id: 'crm-1', customerPhone: '(12) 99111-2222', customerName: 'Maria', operationDate: '2026-10-01', totalCents: 5000 },
          { ...ORDERS[0], id: 'crm-2', customerPhone: '12991112222', customerName: 'Maria', operationDate: '2026-10-15', totalCents: 7000 },
          { ...ORDERS[0], id: 'crm-3', customerPhone: '(12) 99888-7777', customerName: 'Lucas', operationDate: '2026-12-28', totalCents: 4000 },
        ],
        truncated: false,
      });

    render(<ReportsPage ownerId="u1" products={PRODUCTS} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Clientes (CRM)' }));

    expect(await screen.findByText('Clientes sumidos (recompra)')).toBeInTheDocument();
    expect(screen.getByText('Top clientes (VIPs)')).toBeInTheDocument();
    expect(screen.getAllByText('Maria Oliveira').length).toBeGreaterThanOrEqual(2);
    const waLink = screen.getByRole('link', { name: 'Chamar no WhatsApp' });
    expect(waLink).toHaveAttribute('href', expect.stringMatching(/^https:\/\/wa\.me\/5512991112222\?text=/));
  });
});
