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

    // Fecha aba vazia sem confirmação
    await user.click(screen.getByRole('button', { name: /Fechar aba João Silva/i }));
    expect(screen.queryByRole('tab', { name: 'João Silva' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Maria' })).toHaveAttribute('aria-selected', 'true');

    // Fecha aba com itens exige confirmação
    await user.click(screen.getByRole('button', { name: /Fechar aba Maria/i }));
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

    const qtyChoc = screen.getByRole('spinbutton', { name: /Quantidade de Esfiha Chocolate/i });
    expect(qtyChoc).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(qtyChoc).toHaveValue(2);
    await user.keyboard('{ArrowLeft}');
    expect(qtyChoc).toHaveValue(1);
    await user.keyboard('{Enter}');
    expect(searchInput).toHaveFocus();
    expect(searchInput).toHaveValue('');

    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{ArrowLeft}');
    expect(screen.queryByRole('spinbutton', { name: /Quantidade de Esfiha Carne/i })).not.toBeInTheDocument();
    expect(searchInput).toHaveFocus();
  });

  it('volta para busca com Shift + Tab, marca brinde, desconto e exibe campo de troco e resumo WhatsApp', async () => {
    const user = userEvent.setup();
    render(<NewOrderPage ownerId="u1" products={PRODUCTS} zones={[]} storeSettings={null} onOrderCreated={vi.fn()} />);
    await openFirstTab(user, 'Cliente Teste');

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    const customerNameInput = screen.getByPlaceholderText(/Nome do cliente/i);
    await user.tab();
    expect(customerNameInput).toHaveFocus();
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(searchInput).toHaveFocus();

    await user.type(searchInput, 'Choc');
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{Enter}');
    await user.type(searchInput, 'Carne');
    await user.keyboard('{ArrowRight}');

    await user.click(screen.getByRole('button', { name: /Marcar Esfiha Carne como brinde/i }));
    await user.type(screen.getByLabelText(/Desconto no valor total/i), '2,00');
    expect(screen.getByRole('button', { name: /Registrar pedido · R\$\s*7,00/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dinheiro' }));
    expect(screen.getByLabelText(/Precisa de troco para\?/i)).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Pix' }));
    expect(screen.queryByText('Resumo para WhatsApp')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copiar resumo do pedido/i })).toBeInTheDocument();
  });
});
