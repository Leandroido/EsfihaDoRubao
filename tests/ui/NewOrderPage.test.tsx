import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NewOrderPage } from '@/src/pages/NewOrderPage';
import type { AddressSuggestion } from '@/src/services/addressLookupService';
import type { DeliveryZone, DeliveryZoneInput, Product } from '@/src/types/catalog';
import type { StoreSettings } from '@/src/types/settings';
import type { DailyStaffEntry } from '@/src/types/staff';

const createOrderMock = vi.fn(async (_ownerId: string, input: Record<string, unknown>) => ({
  ...input,
  id: 'ord-1',
  orderNumber: '1900-00',
  operationDate: '2026-12-22',
  status: 'em_preparo',
  subtotalCents: 650,
  totalCents: 650,
  changeDueCents: 0,
  ownerId: 'u1',
  createdAt: '2026-12-22T10:00:00.000Z',
  updatedAt: '2026-12-22T10:00:00.000Z',
}));

vi.mock('@/src/services/orderService', () => ({
  createOrder: (...args: [string, Record<string, unknown>]) => createOrderMock(...args),
}));

let mockStreetSuggestions: AddressSuggestion[] = [];

vi.mock('@/src/services/addressLookupService', () => ({
  fetchAddressByCep: vi.fn(),
  searchAddressesByStreet: vi.fn(async () => mockStreetSuggestions),
}));

let mockDailyEsfiheiros: DailyStaffEntry[] = [];
vi.mock('@/src/services/dailyStaffOps', () => ({
  subscribeDailyEsfiheirosByDate: vi.fn((_date: string, onData: (items: DailyStaffEntry[]) => void) => {
    onData(mockDailyEsfiheiros);
    return vi.fn();
  }),
}));

const PRODUCTS: Product[] = [
  { id: 'p1', code: '1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p2', code: '10', name: 'Esfiha Chocolate', category: 'esfiha_doce', priceCents: 900, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p3', code: '99', name: 'Refrigerante Inativo', category: 'bebida', priceCents: 500, active: false, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p4', code: '4', name: 'Esfiha Palmito', category: 'esfiha_salgada', priceCents: 800, active: true, unavailable: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const OPEN_SHIFT_SETTINGS: StoreSettings = {
  pixKey: '',
  pixMerchantName: '',
  pixMerchantCity: '',
  activeOperationDate: '2026-12-22',
  shiftStatus: 'open',
  shiftOpenedAt: '2026-12-22T17:00:00.000Z',
  updatedBy: 'u1',
  updatedAt: '2026-12-22T17:00:00.000Z',
};

async function openFirstTab(user: ReturnType<typeof userEvent.setup>, name = '') {
  const input = screen.getByLabelText(/Nome do cliente \(opcional\)/i);
  if (name) await user.type(input, name);
  await user.click(screen.getByRole('button', { name: /Abrir pedido/i }));
}

describe('NewOrderPage', () => {
  beforeEach(() => {
    localStorage.clear();
    createOrderMock.mockClear();
    mockStreetSuggestions = [];
    mockDailyEsfiheiros = [];
  });

  it('pede nome ao abrir sem abas, usa Pedido 1 se vazio e foca Buscar item', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={[]} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);

    expect(screen.getByText(/Abrir novo pedido/i)).toBeInTheDocument();
    await openFirstTab(user, '');

    expect(screen.getByRole('tab', { name: 'Pedido 1' })).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: /Buscar item do cardápio/i }));
  });

  it('gerencia múltiplas abas, sincroniza nome, confirma ao fechar com itens e fecha ao salvar', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={OPEN_SHIFT_SETTINGS} onOrderCreated={vi.fn()} />);

    await openFirstTab(user, 'Maria');
    expect(screen.getByRole('tab', { name: 'Maria' })).toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    await user.click(screen.getByRole('button', { name: /Novo pedido/i }));
    await openFirstTab(user, 'João');
    expect(screen.getByRole('tab', { name: 'João' })).toHaveAttribute('aria-selected', 'true');

    await user.clear(screen.getByPlaceholderText(/Nome do cliente/i));
    await user.type(screen.getByPlaceholderText(/Nome do cliente/i), 'João Silva');
    expect(screen.getByRole('tab', { name: 'João Silva' })).toBeInTheDocument();

    // Exclui aba vazia sem confirmação
    await user.click(screen.getByRole('button', { name: /Excluir aba João Silva/i }));
    expect(screen.queryByRole('tab', { name: 'João Silva' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Maria' })).toHaveAttribute('aria-selected', 'true');

    // Exclui aba com itens exige confirmação
    await user.click(screen.getByRole('button', { name: /Excluir aba Maria/i }));
    expect(screen.getByRole('dialog', { name: /Fechar aba Maria/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByRole('tab', { name: 'Maria' })).toBeInTheDocument();

    // Salva pedido em retirada -> fecha a aba automaticamente
    await user.click(screen.getByRole('radio', { name: 'Retirada' }));
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    expect(createOrderMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('tab', { name: 'Maria' })).not.toBeInTheDocument();
    expect(screen.getByText(/Abrir novo pedido/i)).toBeInTheDocument();
  });

  it('inclui item com seta direita, ajusta qtd, remove em 0 e limpa busca no Enter', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Balcão');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Choc');
    await user.keyboard('{ArrowRight}');

    const qtyChoc = screen.getByRole('textbox', { name: /Quantidade de Esfiha Chocolate/i });
    expect(qtyChoc).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(qtyChoc).toHaveValue('2');
    await user.keyboard('{ArrowLeft}');
    expect(qtyChoc).toHaveValue('1');
    await user.keyboard('{Enter}');
    expect(searchInput).toHaveFocus();
    expect(searchInput).toHaveValue('');

    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{ArrowLeft}');
    expect(screen.queryByRole('textbox', { name: /Quantidade de Esfiha Carne/i })).not.toBeInTheDocument();
    expect(searchInput).toHaveFocus();
  });

  it('vai da busca para o primeiro controle do checkout com Tab, volta com Shift+Tab e testa brinde/desconto/troco/WhatsApp', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Cliente Teste');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    const lojaRadio = screen.getByRole('radio', { name: 'Loja' });

    await user.tab();
    expect(lojaRadio).toHaveFocus();

    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(searchInput).toHaveFocus();

    await user.type(searchInput, 'Choc');
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{Enter}');
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    const notesInputs = screen.getAllByPlaceholderText(/Observação do item/i);
    await user.click(notesInputs[notesInputs.length - 1]);
    await user.keyboard('{Enter}');
    expect(searchInput).toHaveFocus();

    await user.click(screen.getByRole('button', { name: /Marcar Esfiha Carne como brinde/i }));
    await user.type(screen.getByLabelText(/Desconto no valor total/i), '2,00');
    expect(screen.getByRole('button', { name: /Registrar pedido · R\$\s*7,00/i })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Dinheiro' }));
    expect(screen.getByLabelText(/Precisa de troco para\?/i)).toHaveFocus();
    await user.click(screen.getByRole('radio', { name: 'Pix' }));
    expect(screen.queryByText('Resumo para WhatsApp')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copiar resumo do pedido/i })).toBeInTheDocument();
  });

  it('segue ordem sequencial de Tab e Shift+Tab no checkout conforme o DOM', async () => {
    const user = userEvent.setup();
    const zones: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={zones} storeSettings={OPEN_SHIFT_SETTINGS} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, '');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Loja' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Pix' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Delivery' })).toHaveFocus();
    await user.tab();
    expect(screen.getByPlaceholderText(/Nome do cliente/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Telefone')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Rua ou Avenida')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Número')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveFocus();
    await user.tab();
    expect(screen.getByPlaceholderText(/Complemento \/ Ponto de referência/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByPlaceholderText(/Observação geral do pedido/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText(/Desconto no valor total/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: /Imprimir comanda logo após salvar/i })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: /Registrar pedido/i })).toHaveFocus();

    await user.click(screen.getByRole('radio', { name: 'Loja' }));
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(searchInput).toHaveFocus();
  });

  it('navega pelos radiogroups de Canal, Pagamento e Tipo de Entrega com setas cíclicas e único ponto de Tab', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teclado');

    const lojaRadio = screen.getByRole('radio', { name: 'Loja' });
    const app99Radio = screen.getByRole('radio', { name: '99' });
    const ifoodRadio = screen.getByRole('radio', { name: 'iFood' });
    expect(lojaRadio).toHaveAttribute('tabindex', '0');
    expect(app99Radio).toHaveAttribute('tabindex', '-1');
    expect(ifoodRadio).toHaveAttribute('tabindex', '-1');

    lojaRadio.focus();
    await user.keyboard('{ArrowRight}');
    expect(app99Radio).toHaveAttribute('aria-checked', 'true');
    expect(app99Radio).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(ifoodRadio).toHaveAttribute('aria-checked', 'true');
    expect(ifoodRadio).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(lojaRadio).toHaveAttribute('aria-checked', 'true');
    expect(lojaRadio).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(ifoodRadio).toHaveAttribute('aria-checked', 'true');
    expect(ifoodRadio).toHaveFocus();

    // Tab sai do grupo de Canal direto para o grupo de Pagamento do app e navega por setas
    await user.tab();
    const paidByAppRadio = screen.getByRole('radio', { name: 'Pago pelo app' });
    const cashAppRadio = screen.getByRole('radio', { name: 'Dinheiro na entrega' });
    expect(paidByAppRadio).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(cashAppRadio).toHaveAttribute('aria-checked', 'true');
    expect(cashAppRadio).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText(/Valor presumido \/ repasse iFood/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText(/Valor a cobrar do cliente/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText(/Precisa de troco para\?/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Delivery' })).toHaveFocus();

    // Volta para Loja e testa setas de pagamento e tipo de entrega
    await user.click(lojaRadio);
    const pixRadio = screen.getByRole('radio', { name: 'Pix' });
    const dinheiroRadio = screen.getByRole('radio', { name: 'Dinheiro' });
    const aPrazoRadio = screen.getByRole('radio', { name: 'A prazo' });
    pixRadio.focus();
    await user.keyboard('{ArrowRight}');
    expect(dinheiroRadio).toHaveAttribute('aria-checked', 'true');
    expect(dinheiroRadio).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(pixRadio).toHaveAttribute('aria-checked', 'true');
    await user.keyboard('{ArrowLeft}');
    expect(aPrazoRadio).toHaveAttribute('aria-checked', 'true');

    const deliveryRadio = screen.getByRole('radio', { name: 'Delivery' });
    const pickupRadio = screen.getByRole('radio', { name: 'Retirada' });
    deliveryRadio.focus();
    await user.keyboard('{ArrowRight}');
    expect(pickupRadio).toHaveAttribute('aria-checked', 'true');
    expect(pickupRadio).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(deliveryRadio).toHaveAttribute('aria-checked', 'true');
    expect(deliveryRadio).toHaveFocus();
  });

  it('consome editOrderRequest e não reabre aba de edição excluída ao trocar de página e voltar', async () => {
    const user = userEvent.setup();
    let pendingRequest: { order: Parameters<NonNullable<Parameters<typeof NewOrderPage>[0]['onOrderCreated']>>[0]; seq: number } | null = {
      order: {
        id: 'ord-edit-1',
        orderNumber: '2055-00',
        operationDate: '2026-12-23',
        status: 'em_preparo',
        fulfillmentType: 'retirada',
        items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 1, notes: '' }],
        customerName: 'Carlos',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        subtotalCents: 650,
        deliveryFeeCents: 0,
        totalCents: 650,
        paymentMethod: 'pix',
        changeForCents: null,
        changeDueCents: 0,
        notes: '',
        ownerId: 'u1',
        createdAt: '2026-12-23T10:00:00.000Z',
        updatedAt: '2026-12-23T10:00:00.000Z',
      },
      seq: 1,
    };

    const { unmount } = render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={null}
        editOrderRequest={pendingRequest}
        onConsumeEditRequest={() => { pendingRequest = null; }}
        onOrderCreated={vi.fn()}
      />,
    );

    expect(pendingRequest).toBeNull();
    expect(screen.getByRole('heading', { name: /Editando Pedido #2055-00/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Cancelar edição de #2055-00/i }));
    expect(screen.queryByRole('heading', { name: /Editando Pedido #2055-00/i })).not.toBeInTheDocument();

    unmount();
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={null}
        editOrderRequest={pendingRequest}
        onConsumeEditRequest={() => { pendingRequest = null; }}
        onOrderCreated={vi.fn()}
      />,
    );

    expect(screen.queryByRole('heading', { name: /Editando Pedido #2055-00/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Abrir novo pedido/i)).toBeInTheDocument();
  });

  it('autocompleta nome, endereço, observação fixa e taxa ao digitar telefone em aba vazia', async () => {
    const user = userEvent.setup();
    const lookupMock = vi.fn(async () => ({
      customerName: 'Mariana Souza',
      customerPhone: '(12) 99123-4567',
      address: {
        cep: '12200-000',
        city: 'São José dos Campos',
        state: 'SP',
        street: 'Rua das Acácias',
        number: '42',
        neighborhood: 'Centro',
        complement: 'Apto 3',
      },
      deliveryFeeCents: 600,
      deliveryNotes: 'Portão azul',
      source: 'customer' as const,
    }));

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[{ id: 'z1', neighborhood: 'Centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]}
        storeSettings={null}
        onLookupCustomerByPhone={lookupMock}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, '');
    await user.type(screen.getByLabelText('Telefone'), '12991234567');

    expect(await screen.findByText(/Dados preenchidos do último pedido de Mariana Souza/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Nome do cliente/i)).toHaveValue('Mariana Souza');
    expect(screen.getByLabelText('Rua ou Avenida')).toHaveValue('Rua das Acácias');
    expect(screen.getByLabelText('Número')).toHaveValue('42');
    expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveValue('Centro — R$\u00A06,00');
    expect(screen.getByLabelText(/Observação fixa do cliente/i)).toHaveValue('Portão azul');
  });

  it('mostra campo telefone na abertura do pedido e já abre a aba preenchida com observação fixa ao encontrar cliente', async () => {
    const user = userEvent.setup();
    const lookupMock = vi.fn(async () => ({
      customerName: 'Ricardo Lima',
      customerPhone: '(12) 98888-7777',
      address: {
        cep: '12210-000',
        city: 'São José dos Campos',
        state: 'SP',
        street: 'Av. Brasil',
        number: '120',
        neighborhood: 'Centro',
        complement: '',
      },
      deliveryFeeCents: 600,
      deliveryNotes: 'Interfone quebrado',
      source: 'customer' as const,
    }));
    const upsertMock = vi.fn(async () => undefined);

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[{ id: 'z1', neighborhood: 'Centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]}
        storeSettings={OPEN_SHIFT_SETTINGS}
        onLookupCustomerByPhone={lookupMock}
        onUpsertCustomer={upsertMock}
        onOrderCreated={vi.fn()}
      />,
    );

    const phoneInput = screen.getByLabelText(/Telefone \(opcional\)/i);
    await user.type(phoneInput, '(12) 98888-7777');

    expect(await screen.findByText(/Cliente encontrado:/i)).toBeInTheDocument();
    expect(screen.getByText(/Interfone quebrado/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Nome do cliente \(opcional\)/i)).toHaveValue('Ricardo Lima');

    await user.click(screen.getByRole('button', { name: /Abrir pedido/i }));

    expect(screen.getByRole('tab', { name: 'Ricardo Lima' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Telefone')).toHaveValue('(12) 98888-7777');
    expect(screen.getByLabelText('Rua ou Avenida')).toHaveValue('Av. Brasil');
    expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveValue('Centro — R$\u00A06,00');
    expect(screen.getByLabelText(/Observação fixa do cliente/i)).toHaveValue('Interfone quebrado');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));

    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(upsertMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ customerPhone: '(12) 98888-7777', customerName: 'Ricardo Lima' }),
      'Interfone quebrado',
    );
  });

  it('pergunta antes de finalizar delivery com taxa zero, foca bairro/taxa ao clicar em Não e aceita Ctrl+Enter', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[{ id: 'z1', neighborhood: 'Centro', feeCents: 0, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]}
        storeSettings={OPEN_SHIFT_SETTINGS}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, 'Teste Taxa Zero');
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.type(screen.getByLabelText('Rua ou Avenida'), 'Rua A');
    await user.type(screen.getByLabelText('Número'), '10');
    const zoneCombobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    await user.click(zoneCombobox);
    await user.click(screen.getByRole('button', { name: /^Centro/i }));

    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(screen.getByRole('dialog', { name: /Finalizar com taxa R\$ 0,00\?/i })).toBeInTheDocument();
    expect(createOrderMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Não' }));
    expect(screen.queryByRole('dialog', { name: /Finalizar com taxa R\$ 0,00\?/i })).not.toBeInTheDocument();
    await new Promise((resolve) => window.setTimeout(resolve, 20));
    expect(zoneCombobox).toHaveFocus();

    await user.keyboard('{Control>}{Enter}{/Control}');
    await user.click(screen.getByRole('button', { name: 'Sim, finalizar' }));
    expect(createOrderMock).toHaveBeenCalledTimes(1);
  });

  it('exibe botão Cancelar edição ao lado de Salvar alterações e fecha a aba de edição ao clicar', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[{ id: 'z1', neighborhood: 'Centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]}
        storeSettings={null}
        editOrderRequest={{
          seq: 1,
          order: {
            id: 'ord-edit',
            orderNumber: '2015-01',
            operationDate: '2026-12-22',
            status: 'em_preparo',
            fulfillmentType: 'delivery',
            items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: '' }],
            customerName: 'Ana Paula',
            customerPhone: '',
            address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
            subtotalCents: 1300,
            deliveryFeeCents: 600,
            totalCents: 1900,
            paymentMethod: 'pix',
            changeForCents: null,
            changeDueCents: 0,
            notes: '',
            ownerId: 'u1',
            createdAt: '2026-12-22T20:15:01.000Z',
            updatedAt: '2026-12-22T20:15:01.000Z',
          },
        }}
        onOrderCreated={vi.fn()}
      />,
    );

    const cancelButton = await screen.findByRole('button', { name: 'Cancelar edição' });
    const saveButton = screen.getByRole('button', { name: /Salvar alterações/i });
    expect(cancelButton.parentElement).toBe(saveButton.parentElement);

    await user.click(cancelButton);
    expect(screen.getByText(/Edição do pedido #2015-01 cancelada\./i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar edição' })).not.toBeInTheDocument();
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it('exibe opções Loja (padrão), 99 e iFood lado a lado e envia o canal selecionado ao salvar', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={OPEN_SHIFT_SETTINGS}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, 'Cliente App');
    const lojaBtn = screen.getByRole('radio', { name: 'Loja' });
    const app99Btn = screen.getByRole('radio', { name: '99' });
    const ifoodBtn = screen.getByRole('radio', { name: 'iFood' });

    expect(lojaBtn).toHaveAttribute('aria-checked', 'true');
    expect(lojaBtn).toHaveAttribute('title', 'Esfiha do Rubão');
    expect(app99Btn).toHaveAttribute('aria-checked', 'false');
    expect(ifoodBtn).toHaveAttribute('aria-checked', 'false');
    expect(lojaBtn.parentElement).toHaveClass('grid-cols-3');

    await user.click(ifoodBtn);
    expect(ifoodBtn).toHaveAttribute('aria-checked', 'true');
    expect(lojaBtn).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('radio', { name: 'Pix' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Dinheiro' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'A prazo' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Pago pelo app' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Dinheiro na entrega' })).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('radio', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/Informe o valor presumido/i);
    expect(createOrderMock).not.toHaveBeenCalled();

    const profitInput = screen.getByLabelText(/Valor presumido \/ repasse iFood/i);
    await user.type(profitInput, '500');
    const paidInput = screen.getByLabelText(/Valor pago pelo cliente no app iFood/i);
    await user.type(paidInput, '890');
    expect(profitInput.parentElement?.parentElement).toHaveClass('grid-cols-2');
    expect(paidInput.parentElement?.parentElement).toBe(profitInput.parentElement?.parentElement);
    expect(screen.getByLabelText(/Desconto no valor total/i)).toHaveValue('1,50');
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));

    expect(createOrderMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        channel: 'ifood',
        paymentMethod: 'ifood',
        appNetProfitCents: 500,
        appCustomerPaidCents: 890,
        discountCents: 150,
        changeForCents: null,
      }),
    );
  });

  it('oculta pagamento e define 99 automaticamente ao escolher canal 99 com acréscimo e exibe total sem deduzir taxa na entrega', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[{ id: 'z1', neighborhood: 'Centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]}
        storeSettings={OPEN_SHIFT_SETTINGS}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, 'Carlos');
    await user.click(screen.getByRole('radio', { name: '99' }));
    expect(screen.queryByRole('radio', { name: 'Pix' })).not.toBeInTheDocument();
    const profitInput = screen.getByLabelText(/Valor presumido \/ repasse 99/i);
    await user.type(profitInput, '2100');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.type(screen.getByLabelText('Rua ou Avenida'), 'Rua A');
    await user.type(screen.getByLabelText('Número'), '10');
    await user.click(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i }));
    await user.click(screen.getByRole('button', { name: /^Centro/i }));

    expect(screen.getByLabelText(/Desconto no valor total/i)).toHaveValue('-8,50');
    expect(screen.getByRole('button', { name: /Registrar pedido · R\$\s*21,00/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Registrar pedido · R\$\s*21,00/i }));

    expect(createOrderMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        channel: '99',
        paymentMethod: '99',
        deliveryFeeCents: 600,
        discountCents: -850,
        appNetProfitCents: 2100,
        changeForCents: null,
      }),
    );
  });

  it('permite dinheiro na entrega em pedido iFood exigindo valor a cobrar e calculando troco sobre ele', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={OPEN_SHIFT_SETTINGS} onOrderCreated={vi.fn()} />,
    );

    await openFirstTab(user, 'Fernanda');
    await user.click(screen.getByRole('radio', { name: 'iFood' }));
    await user.click(screen.getByRole('radio', { name: 'Dinheiro na entrega' }));
    expect(screen.getByRole('radio', { name: 'Dinheiro na entrega' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('radio', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.type(screen.getByLabelText(/Valor presumido \/ repasse iFood/i), '3000');

    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Informe o valor a cobrar do cliente em dinheiro/i);
    expect(createOrderMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Valor a cobrar do cliente/i), '4500');
    await user.type(screen.getByLabelText(/Precisa de troco para/i), '50,00');
    expect(screen.getByText(/Troco a levar:/i).parentElement).toHaveTextContent(/R\$\s*5,00/);

    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    expect(createOrderMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        channel: 'ifood',
        paymentMethod: 'dinheiro',
        appNetProfitCents: 3000,
        appCustomerPaidCents: 4500,
        changeForCents: 5000,
      }),
    );
  });

  it('exige nome e telefone para pagamento A prazo no canal Loja', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={OPEN_SHIFT_SETTINGS} onOrderCreated={vi.fn()} />,
    );

    await openFirstTab(user, '');
    await user.click(screen.getByRole('radio', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    await user.click(screen.getByRole('radio', { name: 'A prazo' }));
    expect(screen.getByText(/informe o telefone do cliente/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Informe o nome do cliente/i);
    expect(createOrderMock).not.toHaveBeenCalled();

    await user.type(screen.getByPlaceholderText(/Nome do cliente \*/i), 'Carlos');
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Informe um telefone válido/i);
    expect(createOrderMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Telefone'), '12991234567');
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));

    expect(createOrderMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        channel: 'loja',
        paymentMethod: 'a_prazo',
        customerName: 'Carlos',
        customerPhone: '12991234567',
      }),
    );
  });

  it('pergunta se é nova pessoa para pagamento a prazo quando o telefone não está cadastrado', async () => {
    const user = userEvent.setup();
    const getCustomerRecordMock = vi.fn().mockResolvedValue(null);
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={OPEN_SHIFT_SETTINGS}
        onGetCustomerRecordByPhone={getCustomerRecordMock}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, '');
    await user.click(screen.getByRole('radio', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('radio', { name: 'A prazo' }));
    await user.type(screen.getByPlaceholderText(/Nome do cliente \*/i), 'Novo Cliente');
    await user.type(screen.getByLabelText('Telefone'), '12988887777');

    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(/Nova pessoa para pagamento a prazo/i);
    expect(createOrderMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Não, revisar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(createOrderMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    await user.click(await screen.findByRole('button', { name: 'Sim, cadastrar' }));
    expect(createOrderMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        paymentMethod: 'a_prazo',
        customerName: 'Novo Cliente',
        customerPhone: '12988887777',
      }),
    );
  });

  it('trava e mantém sempre o nome cadastrado em vendas a prazo quando o telefone já existe', async () => {
    const user = userEvent.setup();
    const getCustomerRecordMock = vi.fn().mockResolvedValue({
      phoneKey: '12991234567',
      phone: '(12) 99123-4567',
      name: 'Maria Cadastrada',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      deliveryFeeCents: 0,
      deliveryNotes: '',
      ownerId: 'u1',
      createdAt: '',
      updatedAt: '',
    });

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={OPEN_SHIFT_SETTINGS}
        onGetCustomerRecordByPhone={getCustomerRecordMock}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, '');
    await user.click(screen.getByRole('radio', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.type(screen.getByPlaceholderText(/Nome do cliente/i), 'Outro Nome');
    await user.type(screen.getByLabelText('Telefone'), '12991234567');
    await user.click(screen.getByRole('radio', { name: 'A prazo' }));

    const nameInput = screen.getByPlaceholderText(/Nome do cliente \*/i) as HTMLInputElement;
    await vi.waitFor(() => {
      expect(nameInput).toHaveValue('Maria Cadastrada');
      expect(nameInput).toHaveAttribute('readonly');
    });

    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));
    expect(createOrderMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        paymentMethod: 'a_prazo',
        customerName: 'Maria Cadastrada',
        customerPhone: '12991234567',
      }),
    );
  });

  it('exibe o botão pequeno de teste de impressão e aciona o callback ao clicar', async () => {
    const user = userEvent.setup();
    const onTestPrint = vi.fn();

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={null}
        onOrderCreated={vi.fn()}
        onTestPrint={onTestPrint}
      />,
    );

    const btn = screen.getByRole('button', { name: /Testar impressão/i });
    expect(btn).toBeInTheDocument();
    await user.click(btn);
    expect(onTestPrint).toHaveBeenCalledTimes(1);
  });

  it('vincula bairro equivalente ao carregar cliente e limpa pendência quando a zona já tem taxa', async () => {
    const user = userEvent.setup();
    localStorage.setItem('esfihadorubao:pending-fee-zones', JSON.stringify(['z1']));
    const lookupMock = vi.fn(async () => ({
      customerName: 'Fernanda',
      customerPhone: '(12) 99777-6666',
      address: {
        cep: '11660-000',
        city: 'Caraguatatuba',
        state: 'SP',
        street: 'Rua B',
        number: '88',
        neighborhood: 'Jd. América',
        complement: '',
      },
      deliveryFeeCents: 800,
      deliveryNotes: '',
      source: 'customer' as const,
    }));

    const { rerender } = render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={null}
        onLookupCustomerByPhone={lookupMock}
        onSaveZone={vi.fn(async () => null)}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, '');
    await user.type(screen.getByLabelText('Telefone'), '12997776666');
    expect(await screen.findByText(/Dados preenchidos do último pedido de Fernanda/i)).toBeInTheDocument();

    rerender(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[{ id: 'z1', neighborhood: 'Jardim América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]}
        storeSettings={null}
        onLookupCustomerByPhone={lookupMock}
        onSaveZone={vi.fn(async () => null)}
        onOrderCreated={vi.fn()}
      />,
    );

    expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveValue(
      'Jardim América — R$\u00A08,00',
    );
    expect(screen.queryByText(/Novo bairro pré-cadastrado/i)).not.toBeInTheDocument();
  });

  // =========================================================================
  // Fluxos Consolidados do Cardápio (CatalogPicker)
  // =========================================================================

  it('exibe apenas produtos ativos, filtra por categoria e adiciona item ao clicar', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Cliente Cardapio');

    expect(screen.queryByText('Refrigerante Inativo')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Esfiha Doce' }));
    expect(screen.queryByText('Esfiha Carne')).not.toBeInTheDocument();
    expect(screen.getByText('Esfiha Chocolate')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Adicionar Esfiha Chocolate/i }));
    expect(screen.getByRole('textbox', { name: /Quantidade de Esfiha Chocolate/i })).toHaveValue('1');
  });

  it('navega com setas no cardápio, adiciona com Enter e busca por código com correspondência exata', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Cliente Teclado');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.click(searchInput);
    await user.type(searchInput, '10');
    expect(screen.queryByText('Esfiha Carne')).not.toBeInTheDocument();
    expect(screen.getByText('Esfiha Chocolate')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(screen.getByRole('textbox', { name: /Quantidade de Esfiha Chocolate/i })).toHaveValue('1');
  });

  it('bloqueia produto indisponível no momento e impede adição por Enter ou seta direita', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Indisponivel');

    expect(screen.getByText('Indisponível no momento')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Esfiha Palmito indisponível no momento/i })).toBeDisabled();

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.click(searchInput);
    await user.type(searchInput, 'Palmito');
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('textbox', { name: /Quantidade de Esfiha Palmito/i })).not.toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.queryByRole('textbox', { name: /Quantidade de Esfiha Palmito/i })).not.toBeInTheDocument();
  });

  // =========================================================================
  // Fluxos Consolidados do Carrinho de Rascunho (DraftCartPanel)
  // =========================================================================

  it('seleciona quantidade ao clicar e aceita apenas dígitos numéricos', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Quantidade');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    const qtyInput = screen.getByRole('textbox', { name: /Quantidade de Esfiha Carne/i }) as HTMLInputElement;
    await user.click(qtyInput);
    expect(qtyInput.selectionStart).toBe(0);
    expect(qtyInput.selectionEnd).toBe(1);

    await user.keyboard('abc');
    expect(qtyInput.value).toBe('1');

    await user.keyboard('7');
    expect(qtyInput.value).toBe('7');
    expect(screen.getByRole('button', { name: /Registrar pedido · R\$\s*45,50/i })).toBeInTheDocument();
  });

  it('pula para observação do item com Tab a partir da quantidade', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Tab Obs');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    const qtyInput = screen.getByRole('textbox', { name: /Quantidade de Esfiha Carne/i });
    expect(qtyInput).toHaveFocus();

    await user.tab();
    expect(screen.getByPlaceholderText(/Observação do item/i)).toHaveFocus();
  });

  it('permite editar valor unitário inline inclusive para R$ 0,00', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Preco Unitario');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    const priceInput = screen.getByLabelText(/Valor unitário de Esfiha Carne/i);
    await user.clear(priceInput);
    await user.type(priceInput, '5,00');
    expect(screen.getByRole('button', { name: /Registrar pedido · R\$\s*5,00/i })).toBeInTheDocument();

    await user.clear(priceInput);
    await user.type(priceInput, '0');
    expect(screen.getByRole('button', { name: /Registrar pedido · R\$\s*0,00/i })).toBeInTheDocument();
  });

  // =========================================================================
  // Fluxos Consolidados de Endereço e Taxa de Entrega (AddressFieldsSection)
  // =========================================================================

  it('oculta CEP e Cidade na entrega e posiciona Rua antes de Número', async () => {
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    const user = userEvent.setup();
    await openFirstTab(user, 'Teste Endereco Layout');

    expect(screen.queryByLabelText('CEP')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Cidade')).not.toBeInTheDocument();

    const inputs = screen.getAllByRole('textbox');
    const streetIdx = inputs.indexOf(screen.getByLabelText('Rua ou Avenida'));
    const numberIdx = inputs.indexOf(screen.getByLabelText('Número'));
    expect(streetIdx).toBeGreaterThanOrEqual(0);
    expect(numberIdx).toBeGreaterThan(streetIdx);
  });

  it('permite editar taxa de bairro existente inline e atualizar o total', async () => {
    const user = userEvent.setup();
    const onSaveZone = vi.fn(async () => null);
    const zones: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={zones} storeSettings={null} onSaveZone={onSaveZone} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Edicao Taxa');

    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    await user.click(combobox);
    await user.click(screen.getByRole('button', { name: /^Centro/i }));
    expect(combobox).toHaveValue('Centro — R$\u00A05,00');

    await user.click(screen.getByRole('button', { name: /Editar taxa do bairro selecionado/i }));
    const feeInput = screen.getByDisplayValue('5,00');
    await user.clear(feeInput);
    await user.type(feeInput, '8,50');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(onSaveZone).toHaveBeenCalledWith(
        { neighborhood: 'Centro', feeCents: 850, active: true },
        'z1',
      );
    });
  });

  it('permite cadastrar nova taxa e bairro direto pelo combobox de busca', async () => {
    const user = userEvent.setup();
    const onCreateZoneInline = vi.fn(async (_input: DeliveryZoneInput) => ({ id: 'z-novo' }));
    const onSaveZone = vi.fn(async () => null);

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={null}
        onSaveZone={onSaveZone}
        onCreateZoneInline={onCreateZoneInline}
        onOrderCreated={vi.fn()}
      />,
    );
    await openFirstTab(user, 'Teste Novo Bairro Combobox');

    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    await user.type(combobox, 'Jardim Sul');
    await user.click(screen.getByRole('button', { name: /Cadastrar «Jardim Sul»/i }));

    expect(screen.getByDisplayValue('Jardim Sul')).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText('7,00'), '12,00');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(onCreateZoneInline).toHaveBeenCalledWith({
        neighborhood: 'Jardim Sul',
        feeCents: 1200,
        active: true,
      });
    });
  });

  it('pula campo Bairro/Taxa com Tab ao sair do Número quando a taxa já está selecionada', async () => {
    const user = userEvent.setup();
    const zones: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={zones} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Tab Numero');

    const numberInput = screen.getByLabelText('Número');
    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    const complementInput = screen.getByPlaceholderText(/Complemento \/ Ponto de referência/i);

    await user.click(numberInput);
    await user.tab();
    expect(combobox).toHaveFocus();

    await user.click(screen.getByRole('button', { name: /^Centro/i }));
    await user.click(numberInput);
    await user.tab();
    expect(complementInput).toHaveFocus();
  });

  it('busca sugestões de rua ao digitar e vincula bairro existente ao selecionar sugestão', async () => {
    const user = userEvent.setup();
    mockStreetSuggestions = [{
      cep: '12200-000',
      street: 'Rua Principal',
      neighborhood: 'centro',
      city: 'São José dos Campos',
      state: 'SP',
    }];
    const zones: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={zones} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Sugestao Rua');

    const streetInput = screen.getByLabelText('Rua ou Avenida');
    await user.type(streetInput, 'Rua Princ');

    const option = await screen.findByRole('option', { name: /Rua Principal/i });
    await user.click(option);

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveValue(
        'Centro — R$\u00A05,00',
      );
      expect(screen.getByLabelText('Número')).toHaveFocus();
    });
  });

  it('pré-cadastra novo bairro vindo de sugestão de rua com taxa zerada e alerta', async () => {
    const user = userEvent.setup();
    const onCreateZoneInline = vi.fn(async () => ({ id: 'z-new' }));
    const onSaveZone = vi.fn(async () => null);
    mockStreetSuggestions = [{
      cep: '12245-000',
      street: 'Av. das Flores',
      neighborhood: 'Vila Nova',
      city: 'São José dos Campos',
      state: 'SP',
    }];

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={null}
        onCreateZoneInline={onCreateZoneInline}
        onSaveZone={onSaveZone}
        onOrderCreated={vi.fn()}
      />,
    );
    await openFirstTab(user, 'Teste Pre Cadastra Bairro');

    const streetInput = screen.getByLabelText('Rua ou Avenida');
    await user.type(streetInput, 'Av. das');

    const option = await screen.findByRole('option', { name: /Av\. das Flores/i });
    await user.click(option);

    await waitFor(() => {
      expect(onCreateZoneInline).toHaveBeenCalledWith({
        neighborhood: 'Vila Nova',
        feeCents: 0,
        active: true,
      });
    });

    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/Novo bairro pré-cadastrado/i)).toBeInTheDocument();

    const inlineFeeInput = screen.getByLabelText('Valor da taxa do novo bairro');
    await user.type(inlineFeeInput, '9,00');
    await user.click(screen.getByRole('button', { name: 'Salvar taxa' }));

    await waitFor(() => {
      expect(onSaveZone).toHaveBeenCalledWith(
        { neighborhood: 'Vila Nova', feeCents: 900, active: true },
        'z-new',
      );
    });
    expect(screen.queryByText(/Novo bairro pré-cadastrado/i)).not.toBeInTheDocument();
  });

  it('resolve bairro já cadastrado no autopreenchimento do navegador sem sugerir cadastro duplicado', async () => {
    const user = userEvent.setup();
    const zones: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Jardim América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={zones} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Teste Autopreenchimento Bairro');

    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    fireEvent.change(combobox, { target: { value: 'Jd. América' } });

    expect(combobox).toHaveValue('Jardim América — R$\u00A08,00');
    expect(screen.queryByRole('button', { name: /Cadastrar/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Novo bairro pré-cadastrado/i)).not.toBeInTheDocument();
  });

  it('exibe previsão em tempo real com fallback de bairro e salva estimatedTotalMinutes no pedido', async () => {
    const user = userEvent.setup();
    const zones: DeliveryZone[] = [
      { id: 'z-default', neighborhood: 'Bairro Sem Tempo', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z-custom', neighborhood: 'Parque Norte', feeCents: 800, estimatedDeliveryMinutes: 25, region: 'norte', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    const storeSettings: StoreSettings = {
      ...OPEN_SHIFT_SETTINGS,
      basePrepMinutes: 10,
      kitchenCapacityPerMin: 2,
      defaultDeliveryMinutes: 15,
      updatedAt: '2026-12-30T00:00:00.000Z',
    };

    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={zones} storeSettings={storeSettings} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Cliente ETA');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    // 1 esfiha (peso 1) -> 1 forma -> bancada 17 + forno 7 + embalagem 3 = 27 min; sem bairro -> fallback 15 min -> 42 min
    expect(screen.getByText(/Previsão total:/i).parentElement?.parentElement).toHaveTextContent(
      /Previsão total:\s*~42 min.*\(Cozinha: 27 min \+ Entrega: 15 min\).*tempo padrão do bairro/i,
    );

    // Seleciona bairro com tempo próprio (25 min) -> 27 + 25 = 52 min, sem aviso de padrão
    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    await user.click(combobox);
    await user.click(await screen.findByRole('button', { name: /^Parque Norte/i }));
    expect(screen.getByText(/Previsão total:/i).parentElement?.parentElement).toHaveTextContent(
      /Previsão total:\s*~52 min.*\(Cozinha: 27 min \+ Entrega: 25 min\)/i,
    );
    expect(screen.queryByText(/tempo padrão do bairro/i)).not.toBeInTheDocument();

    // Retirada usa apenas cozinha (27 min) e persiste estimatedTotalMinutes ao registrar
    await user.click(screen.getByRole('radio', { name: 'Retirada' }));
    expect(screen.getByText(/Previsão total:/i).parentElement?.parentElement).toHaveTextContent(
      /Previsão total:\s*~27 min.*\(Cozinha: 27 min · Retirada\)/i,
    );
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));

    await waitFor(() => {
      expect(createOrderMock).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({
          estimatedTotalMinutes: 27,
        }),
      );
    });
  });

  it('seleciona bairro pelo teclado (selecionar ao focar, filtro sem acento, Enter avança, Escape cancela e cadastro rápido foca taxa)', async () => {
    const user = userEvent.setup();
    const onSaveZone = vi.fn(async () => null);
    const onCreateZoneInline = vi.fn(async () => ({ id: 'z-criado' }));
    const zones: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Centro', feeCents: 500, estimatedDeliveryMinutes: 10, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z2', neighborhood: 'São José', feeCents: 900, estimatedDeliveryMinutes: 20, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z3', neighborhood: 'São João', feeCents: 1100, estimatedDeliveryMinutes: 22, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={zones}
        storeSettings={null}
        onSaveZone={onSaveZone}
        onCreateZoneInline={onCreateZoneInline}
        onOrderCreated={vi.fn()}
      />,
    );
    await openFirstTab(user, 'Cliente Bairro Teclado');

    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i }) as HTMLInputElement;
    const complementInput = screen.getByPlaceholderText(/Complemento \/ Ponto de referência/i);

    await user.click(combobox);
    await user.type(combobox, 'sao jo');
    const listboxOptions = screen.getAllByRole('option');
    expect(listboxOptions[0]).toHaveAttribute('aria-selected', 'true');
    expect(listboxOptions[0]).toHaveTextContent('São José');

    await user.keyboard('{ArrowDown}');
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByRole('option')[1]).toHaveTextContent('São João');

    await user.keyboard('{Enter}');
    expect(createOrderMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(combobox).toHaveValue('São João — R$\u00A011,00');
    expect(complementInput).toHaveFocus();

    // Ao focar novamente, seleciona texto atual e Escape fecha sem alterar seleção
    await user.click(combobox);
    expect(combobox).toHaveValue('São João');
    expect(combobox.selectionStart).toBe(0);
    expect(combobox.selectionEnd).toBe('São João'.length);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(combobox).toHaveValue('São João — R$\u00A011,00');

    // Sem correspondência: Enter na opção de cadastro rápido abre modal focado no valor da taxa
    await user.click(combobox);
    await user.keyboard('Parque Imperial');
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');
    expect(screen.getByDisplayValue('Parque Imperial')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('7,00')).toHaveFocus();
  });

  it('bloqueia criação de novos pedidos e exibe banner claro quando o turno está fechado', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={{ ...OPEN_SHIFT_SETTINGS, shiftStatus: 'closed', activeOperationDate: null }}
        onOrderCreated={vi.fn()}
      />,
    );

    expect(screen.getByText('Serviço fechado. Aguarde o administrador abrir o turno do dia.')).toBeInTheDocument();
    await openFirstTab(user, 'Cliente Turno Fechado');
    await user.type(screen.getByRole('searchbox', { name: /Buscar item do cardápio/i }), 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('radio', { name: 'Retirada' }));

    const submitButton = screen.getByRole('button', { name: /Registrar pedido/i });
    expect(submitButton).toBeDisabled();

    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(createOrderMock).not.toHaveBeenCalled();
  });

  it('envia activeOperationDate do turno aberto ao criar pedido mesmo após a meia-noite', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={{ ...OPEN_SHIFT_SETTINGS, shiftStatus: 'open', activeOperationDate: '2026-12-31' }}
        onOrderCreated={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Serviço fechado/i)).not.toBeInTheDocument();
    await openFirstTab(user, 'Madrugada');
    await user.type(screen.getByRole('searchbox', { name: /Buscar item do cardápio/i }), 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('radio', { name: 'Retirada' }));
    await user.click(screen.getByRole('button', { name: /Registrar pedido/i }));

    expect(createOrderMock).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        operationDate: '2026-12-31',
      }),
    );
  });

  it('recalcula previsão da bancada considerando apenas esfiheiros ativos do turno', async () => {
    const user = userEvent.setup();
    mockDailyEsfiheiros = [
      { id: '2026-12-22_e1', operationDate: '2026-12-22', staffMemberId: 'e1', staffName: 'Esf 1', staffRole: 'esfiheiro', dailyRateCents: 10000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: '2026-12-22_e2', operationDate: '2026-12-22', staffMemberId: 'e2', staffName: 'Esf 2', staffRole: 'esfiheiro', dailyRateCents: 10000, notes: '', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: '2026-12-22_e3', operationDate: '2026-12-22', staffMemberId: 'e3', staffName: 'Esf 3', staffRole: 'esfiheiro', dailyRateCents: 5000, notes: 'Saiu mais cedo', active: false, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];

    render(
      <NewOrderPage
        ownerId="u1"
        products={PRODUCTS}
        zones={[]}
        storeSettings={{ ...OPEN_SHIFT_SETTINGS, prepStaffCount: 1 }}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, 'Bancada Auto');
    await user.click(screen.getByRole('radio', { name: 'Retirada' }));
    await user.type(screen.getByRole('searchbox', { name: /Buscar item do cardápio/i }), 'Carne');
    await user.keyboard('{ArrowRight}');

    // 1 forma: bancada (17 / 2 ativos = 8.5) + forno 7 + embalagem 3 = 18.5 -> 19 min (ignora o inativo)
    expect(screen.getByText(/Previsão total:/i).parentElement?.parentElement).toHaveTextContent(
      /Previsão total:\s*~19 min.*\(Cozinha: 19 min · Retirada\)/i,
    );
  });
});
