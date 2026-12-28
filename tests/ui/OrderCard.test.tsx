import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { OrderCard } from '@/src/components/OrderCard';
import type { Order } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';

const ORDER: Order = {
  id: 'o2',
  orderNumber: '2010-05',
  operationDate: '2026-12-21',
  status: 'em_preparo',
  fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Esfiha Queijo', unitPriceCents: 700, quantity: 2, notes: '' }],
  customerName: 'Pedro',
  customerPhone: '',
  address: { street: 'Av. Brasil', number: '100', neighborhood: 'Vila Nova', complement: '', city: 'Caraguatatuba', state: 'SP' },
  subtotalCents: 1400,
  deliveryFeeCents: 600,
  totalCents: 2000,
  paymentMethod: 'pix',
  changeForCents: null,
  changeDueCents: 0,
  notes: '',
  ownerId: 'u1',
  createdAt: '2026-12-21T23:10:05.000Z',
  updatedAt: '2026-12-21T23:10:05.000Z',
};

const SETTINGS: StoreSettings = {
  pixKey: '12345678900',
  pixMerchantName: 'Esfiha do Rubao',
  pixMerchantCity: 'Caraguatatuba',
  updatedBy: 'u1',
  updatedAt: '2026-12-21T00:00:00.000Z',
};

describe('OrderCard', () => {
  it('aciona reimpressão, avanço de status, Maps, copia resumo sem chave Pix e copia chave Pix separada', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const onPrint = vi.fn();
    const onChangeStatus = vi.fn();

    render(<OrderCard order={ORDER} storeSettings={SETTINGS} onPrint={onPrint} onChangeStatus={onChangeStatus} />);
    await user.click(screen.getByRole('button', { name: /Reimprimir pedido #2010-05/i }));
    await user.click(screen.getByRole('button', { name: /Saiu para entrega/i }));
    await user.click(screen.getByRole('button', { name: /Copiar resumo do pedido/i }));

    expect(screen.queryByRole('button', { name: /Imprimir Comanda/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Abrir no Maps/i })).not.toBeInTheDocument();
    expect(screen.getByRole('list')).toHaveClass('grid-cols-2');

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0][0] as string;
    expect(copiedText).toContain('Obrigado pelo seu pedido');
    expect(copiedText).toContain('confira os dados do seu pedido');
    expect(copiedText).toContain('2x Esfiha Queijo');
    expect(copiedText).toContain('Pix');
    expect(copiedText).not.toContain('*');
    expect(copiedText).not.toContain('12345678900');
    expect(copiedText).toContain('Esfiha do Rubao');
    expect(copiedText).toContain('Segue chave pix a seguir, CPF');
    expect(copiedText).toMatch(/20,00/);

    await user.click(screen.getByRole('button', { name: /Copiar chave PIX/i }));
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(writeText).toHaveBeenNthCalledWith(2, '12345678900');

    await user.click(screen.getByRole('button', { name: /Copiar link Maps\/Waze/i }));
    expect(writeText).toHaveBeenCalledTimes(3);
    const routeText = writeText.mock.calls[2][0] as string;
    expect(routeText).toContain('Av. Brasil, 100 - Vila Nova');
    expect(routeText).toContain('https://www.google.com/maps/search/?api=1&query=');
    expect(routeText).toContain('https://waze.com/ul?q=');

    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onChangeStatus).toHaveBeenCalledWith('o2', 'saiu_para_entrega');
  });

  it('inclui complemento e observação no texto copiado para Maps/Waze', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    render(
      <OrderCard
        order={{
          ...ORDER,
          address: { ...ORDER.address, complement: 'Casa 2' },
          notes: 'Portão azul, interfone quebrado',
        }}
        storeSettings={SETTINGS}
        onPrint={vi.fn()}
        onChangeStatus={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Copiar link Maps\/Waze/i }));
    const routeText = writeText.mock.calls[0][0] as string;
    expect(routeText).toContain('Nome: Pedro');
    expect(routeText).toContain('Pagamento: Pix');
    expect(routeText).toContain('Endereço: Av. Brasil, 100 - Vila Nova - Casa 2');
    expect(routeText).toContain('Obs: Portão azul, interfone quebrado');
    expect(routeText).toContain('\n\nGoogle Maps:\nhttps://www.google.com/maps/search/?api=1&query=');
    expect(routeText).toContain('\n\nWaze:\nhttps://waze.com/ul?q=');
  });

  it('exibe Retirada no balcão, botão de WhatsApp e oculta Maps em pedidos de retirada', () => {
    render(
      <OrderCard
        order={{ ...ORDER, fulfillmentType: 'retirada', deliveryFeeCents: 0, totalCents: 1400, paymentMethod: 'cartao_debito' }}
        storeSettings={SETTINGS}
        onPrint={vi.fn()}
        onChangeStatus={vi.fn()}
      />,
    );
    expect(screen.getByText('Retirada no balcão')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copiar resumo do pedido/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copiar chave PIX/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Abrir no Maps/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copiar link Maps\/Waze/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Saiu para entrega/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Entrega R\$/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir pedido/i })).not.toBeInTheDocument();
  });

  it('exibe botão de excluir quando canDelete é verdadeiro e chama onRequestDelete', async () => {
    const user = userEvent.setup();
    const onRequestDelete = vi.fn();
    render(
      <OrderCard
        order={ORDER}
        storeSettings={SETTINGS}
        canDelete
        onPrint={vi.fn()}
        onChangeStatus={vi.fn()}
        onRequestDelete={onRequestDelete}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Excluir pedido #2010-05/i }));
    expect(onRequestDelete).toHaveBeenCalledWith(ORDER);
  });

  it('exibe Editar em preparo e Reabrir e editar em pedido concluído para admin', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const { rerender } = render(
      <OrderCard order={ORDER} onPrint={vi.fn()} onChangeStatus={vi.fn()} onEdit={onEdit} />,
    );
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    expect(onEdit).toHaveBeenCalledWith(ORDER);

    const doneOrder: Order = { ...ORDER, status: 'concluido' };
    rerender(<OrderCard order={doneOrder} canReopen={false} onPrint={vi.fn()} onChangeStatus={vi.fn()} onEdit={onEdit} />);
    expect(screen.queryByRole('button', { name: /Reabrir e editar/i })).not.toBeInTheDocument();

    rerender(<OrderCard order={doneOrder} canReopen onPrint={vi.fn()} onChangeStatus={vi.fn()} onEdit={onEdit} />);
    await user.click(screen.getByRole('button', { name: /Reabrir e editar/i }));
    expect(onEdit).toHaveBeenCalledWith(doneOrder);
  });

  it('exibe selo 99 e iFood na fila, oculta para canal loja e mostra total do app sem deduzir a entrega', () => {
    const { rerender } = render(<OrderCard order={{ ...ORDER, channel: 'loja' }} onPrint={vi.fn()} onChangeStatus={vi.fn()} />);
    expect(screen.queryByText('iFood')).not.toBeInTheDocument();
    expect(screen.queryByText('99')).not.toBeInTheDocument();

    rerender(<OrderCard order={{ ...ORDER, channel: '99', deliveryFeeCents: 600, appNetProfitCents: 2000, appCustomerPaidCents: 2590, totalCents: 1400 }} onPrint={vi.fn()} onChangeStatus={vi.fn()} />);
    expect(screen.getByText('99', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s*20,00$/)).toBeInTheDocument();
    expect(screen.queryByText(/^R\$\s*14,00$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Repasse/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pago app/i)).not.toBeInTheDocument();

    rerender(<OrderCard order={{ ...ORDER, channel: 'ifood' }} onPrint={vi.fn()} onChangeStatus={vi.fn()} />);
    expect(screen.getByText('iFood', { selector: 'span' })).toBeInTheDocument();
  });

  it('impede concluir direto delivery em preparo e exibe apenas opção de marcar saiu para entrega', async () => {
    const user = userEvent.setup();
    const onChangeStatus = vi.fn();
    render(<OrderCard order={ORDER} onPrint={vi.fn()} onChangeStatus={onChangeStatus} />);

    await user.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Concluir Direto/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Marcar Saiu para Entrega/i }));
    expect(onChangeStatus).toHaveBeenCalledWith('o2', 'saiu_para_entrega');
  });

  it('exibe botão para selecionar motoboy em delivery quando disponível e oculta em retirada', async () => {
    const user = userEvent.setup();
    const onSelectMotoboy = vi.fn();
    const { rerender } = render(
      <OrderCard order={ORDER} hasMotoboys onSelectMotoboy={onSelectMotoboy} onPrint={vi.fn()} onChangeStatus={vi.fn()} />,
    );

    await user.click(screen.getByRole('button', { name: /Selecionar motoboy do pedido #2010-05/i }));
    expect(onSelectMotoboy).toHaveBeenCalledWith(ORDER);

    rerender(
      <OrderCard
        order={{ ...ORDER, fulfillmentType: 'retirada', deliveryFeeCents: 0 }}
        hasMotoboys
        onSelectMotoboy={onSelectMotoboy}
        onPrint={vi.fn()}
        onChangeStatus={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /Selecionar motoboy/i })).not.toBeInTheDocument();
  });

  it('exibe mostrador de tempo no topo direito e colore toda a borda do card de acordo com a urgência', () => {
    vi.useFakeTimers();
    const fakeNow = new Date('2026-12-28T15:00:00Z').getTime();
    vi.setSystemTime(fakeNow);

    // Pedido criado há 20 minutos (verde)
    const { container, rerender } = render(
      <OrderCard
        order={{ ...ORDER, createdAt: '2026-12-28T14:40:00Z' }}
        onPrint={vi.fn()}
        onChangeStatus={vi.fn()}
      />,
    );
    const card = container.querySelector('article');
    expect(card).toHaveClass('border-2', 'border-emerald-500');
    expect(screen.getByLabelText(/Tempo de espera: 20 min/i)).toBeInTheDocument();

    // Pedido criado há 45 minutos (amarelo)
    rerender(
      <OrderCard
        order={{ ...ORDER, createdAt: '2026-12-28T14:15:00Z' }}
        onPrint={vi.fn()}
        onChangeStatus={vi.fn()}
      />,
    );
    expect(card).toHaveClass('border-2', 'border-amber-500');

    // Pedido criado há 75 minutos (vermelho)
    rerender(
      <OrderCard
        order={{ ...ORDER, createdAt: '2026-12-28T13:45:00Z' }}
        onPrint={vi.fn()}
        onChangeStatus={vi.fn()}
      />,
    );
    expect(card).toHaveClass('border-2', 'border-red-500');

    vi.useRealTimers();
  });
});


