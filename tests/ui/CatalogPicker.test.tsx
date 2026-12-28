import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CatalogPicker } from '@/src/components/CatalogPicker';
import type { Product } from '@/src/types/catalog';

const PRODUCTS: Product[] = [
  { id: 'p1', code: '1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p2', code: '10', name: 'Esfiha Chocolate', category: 'esfiha_doce', priceCents: 900, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'p3', code: '99', name: 'Inativo', category: 'bebida', priceCents: 500, active: false, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('CatalogPicker', () => {
  it('exibe apenas produtos ativos, filtra por categoria e adiciona item ao clicar', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<CatalogPicker products={PRODUCTS} cartItems={[]} onAdd={onAdd} onDecrement={vi.fn()} />);

    expect(screen.queryByText('Inativo')).not.toBeInTheDocument();
    const list = screen.getByRole('list', { name: /Produtos do cardápio/i });
    expect(list).toHaveClass('overflow-y-auto', 'max-h-[300px]');
    expect(list).not.toHaveClass('overscroll-contain');
    await user.click(screen.getByRole('button', { name: 'Esfiha Doce' }));
    expect(screen.queryByText('Esfiha Carne')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Adicionar Esfiha Chocolate/i }));
    expect(onAdd).toHaveBeenCalledWith(PRODUCTS[1]);
  });

  it('navega com setas do teclado, adiciona com Enter e pula para entrega com Tab', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onTabToDelivery = vi.fn();
    render(
      <CatalogPicker
        products={PRODUCTS}
        cartItems={[]}
        onAdd={onAdd}
        onDecrement={vi.fn()}
        onTabToDelivery={onTabToDelivery}
      />,
    );

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.click(searchInput);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onAdd).toHaveBeenCalledWith(PRODUCTS[1]);

    await user.keyboard('{Tab}');
    expect(onTabToDelivery).toHaveBeenCalledTimes(1);
  });

  it('exibe item indisponível no momento com botão desabilitado e bloqueia adição por Enter', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const list: Product[] = [
      { id: 'p4', name: 'Esfiha Palmito', category: 'esfiha_salgada', priceCents: 800, active: true, unavailable: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    render(<CatalogPicker products={list} cartItems={[]} onAdd={onAdd} onDecrement={vi.fn()} />);

    expect(screen.getByText('Indisponível no momento')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Esfiha Palmito indisponível no momento/i })).toBeDisabled();

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.click(searchInput);
    await user.keyboard('{Enter}');
    expect(onAdd).not.toHaveBeenCalled();

    await user.keyboard('{ArrowRight}');
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('inclui item com seta direita, diminui com seta esquerda quando há qtd e limpa busca via sinal', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onDecrement = vi.fn();
    const cartItems = [{ productId: 'p2', productName: 'Esfiha Chocolate', unitPriceCents: 900, quantity: 2, notes: '' }];

    const { rerender } = render(
      <CatalogPicker
        products={PRODUCTS}
        cartItems={cartItems}
        clearSearchSignal={0}
        onAdd={onAdd}
        onDecrement={onDecrement}
      />,
    );

    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.click(searchInput);
    await user.keyboard('{ArrowLeft}');
    expect(onDecrement).not.toHaveBeenCalled();

    await user.keyboard('{ArrowDown}{ArrowRight}{ArrowLeft}');
    expect(onAdd).toHaveBeenCalledWith(PRODUCTS[1]);
    expect(onDecrement).toHaveBeenCalledWith('p2');

    await user.type(searchInput, 'Choc');
    expect(searchInput).toHaveValue('Choc');
    rerender(
      <CatalogPicker
        products={PRODUCTS}
        cartItems={cartItems}
        clearSearchSignal={1}
        onAdd={onAdd}
        onDecrement={onDecrement}
      />,
    );
    expect(searchInput).toHaveValue('');
  });

  it('exibe o código ao lado do produto e permite buscar pelo código com prioridade na correspondência exata', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<CatalogPicker products={PRODUCTS} cartItems={[]} onAdd={onAdd} onDecrement={vi.fn()} />);

    expect(screen.getByText('10')).toBeInTheDocument();
    const searchInput = screen.getByRole('searchbox', { name: /Buscar item do cardápio/i });
    await user.type(searchInput, '10');
    expect(screen.queryByText('Esfiha Carne')).not.toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(onAdd).toHaveBeenCalledWith(PRODUCTS[1]);
  });
});
