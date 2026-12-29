import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NewOrderPage } from '@/src/pages/NewOrderPage';
import type { Product } from '@/src/types/catalog';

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

const PRODUCTS: Product[] = [
  { id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p2', name: 'Esfiha Chocolate', category: 'esfiha_doce', priceCents: 900, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

async function openFirstTab(user: ReturnType<typeof userEvent.setup>, name = '') {
  const input = screen.getByLabelText(/Nome do cliente \(opcional\)/i);
  if (name) await user.type(input, name);
  await user.click(screen.getByRole('button', { name: /Abrir pedido/i }));
}

describe('NewOrderPage', () => {
  beforeEach(() => {
    localStorage.clear();
    createOrderMock.mockClear();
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
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);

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
    await user.click(screen.getByRole('button', { name: 'Retirada' }));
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

  it('pula para rua com Tab quando nome está preenchido, volta com Shift+Tab e testa brinde/desconto/troco/WhatsApp', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Cliente Teste');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    const streetInput = screen.getByLabelText('Rua ou Avenida');
    const customerNameInput = screen.getByPlaceholderText(/Nome do cliente/i);

    await user.tab();
    expect(streetInput).toHaveFocus();

    await user.click(customerNameInput);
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

    await user.click(screen.getByRole('button', { name: 'Dinheiro' }));
    expect(screen.getByLabelText(/Precisa de troco para\?/i)).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Pix' }));
    expect(screen.queryByText('Resumo para WhatsApp')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copiar resumo do pedido/i })).toBeInTheDocument();
  });

  it('pula para o campo nome com Tab quando o nome está vazio', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, '');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    const customerNameInput = screen.getByPlaceholderText(/Nome do cliente/i);
    await user.tab();
    expect(customerNameInput).toHaveFocus();
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(searchInput).toHaveFocus();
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
        storeSettings={null}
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
        storeSettings={null}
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
        storeSettings={null}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, 'Cliente App');
    const lojaBtn = screen.getByRole('button', { name: 'Loja' });
    const app99Btn = screen.getByRole('button', { name: '99' });
    const ifoodBtn = screen.getByRole('button', { name: 'iFood' });

    expect(lojaBtn).toHaveAttribute('aria-pressed', 'true');
    expect(lojaBtn).toHaveAttribute('title', 'Esfiha do Rubão');
    expect(app99Btn).toHaveAttribute('aria-pressed', 'false');
    expect(ifoodBtn).toHaveAttribute('aria-pressed', 'false');
    expect(lojaBtn.parentElement).toHaveClass('grid-cols-3');

    await user.click(ifoodBtn);
    expect(ifoodBtn).toHaveAttribute('aria-pressed', 'true');
    expect(lojaBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: 'Pix' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dinheiro' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'A prazo' })).not.toBeInTheDocument();
    expect(screen.getByText(/definido automaticamente/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Retirada/i }));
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
        storeSettings={null}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, 'Carlos');
    await user.click(screen.getByRole('button', { name: '99' }));
    expect(screen.queryByRole('button', { name: 'Pix' })).not.toBeInTheDocument();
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

  it('exige nome e telefone para pagamento A prazo no canal Loja', async () => {
    const user = userEvent.setup();
    render(
      <NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />,
    );

    await openFirstTab(user, '');
    await user.click(screen.getByRole('button', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    await user.click(screen.getByRole('button', { name: 'A prazo' }));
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
        storeSettings={null}
        onGetCustomerRecordByPhone={getCustomerRecordMock}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, '');
    await user.click(screen.getByRole('button', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.click(screen.getByRole('button', { name: 'A prazo' }));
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
        storeSettings={null}
        onGetCustomerRecordByPhone={getCustomerRecordMock}
        onOrderCreated={vi.fn()}
      />,
    );

    await openFirstTab(user, '');
    await user.click(screen.getByRole('button', { name: /Retirada/i }));
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.type(screen.getByPlaceholderText(/Nome do cliente/i), 'Outro Nome');
    await user.type(screen.getByLabelText('Telefone'), '12991234567');
    await user.click(screen.getByRole('button', { name: 'A prazo' }));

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
});
