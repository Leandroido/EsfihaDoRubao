import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ProductFormModal } from '@/src/components/ProductFormModal';
import type { Product } from '@/src/types/catalog';

const PRODUCTS: Product[] = [
  {
    id: 'p1',
    code: '1',
    name: 'Esfiha Carne',
    category: 'esfiha_salgada',
    priceCents: 650,
    costCents: 250,
    ingredients: [
      { ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 5, totalCostCents: 250 },
    ],
    active: true,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
];

describe('ProductFormModal', () => {
  it('permite criar produto composto selecionando produtos do cardápio e aplicando soma', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => null);

    render(
      <ProductFormModal
        open
        editingProduct={null}
        products={PRODUCTS}
        ingredients={[]}
        onSave={onSave}
        onCreateIngredient={vi.fn(async () => ({}))}
        onClose={vi.fn()}
      />,
    );

    const codeInput = screen.getByLabelText('Código');
    expect(codeInput).toHaveValue('002');
    await user.clear(codeInput);
    await user.type(codeInput, 'C02');

    await user.click(screen.getByRole('button', { name: 'Produto composto' }));
    await user.type(screen.getByPlaceholderText(/Combo 10 Esfihas/i), 'Combo Duplo');

    await user.selectOptions(screen.getByLabelText('Escolher produto componente'), 'p1');
    const qtyInput = screen.getByLabelText('Quantidade do produto componente');
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(screen.getByRole('button', { name: /Incluir/i }));

    await user.click(screen.getByRole('button', { name: /Usar soma/i }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'C02',
        name: 'Combo Duplo',
        category: 'combo',
        priceCents: 1300,
        costCents: 500,
        isComposite: true,
        ingredients: [],
        components: [
          expect.objectContaining({ productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitCostCents: 250, totalCostCents: 500 }),
        ],
      }),
      undefined,
    );
  });

  it('recalcula o código automaticamente ao mudar de categoria na criação e na edição', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <ProductFormModal
        open
        editingProduct={null}
        products={PRODUCTS}
        ingredients={[]}
        onSave={vi.fn(async () => null)}
        onCreateIngredient={vi.fn(async () => ({}))}
        onClose={vi.fn()}
      />,
    );

    const codeInput = screen.getByLabelText('Código');
    const categorySelect = screen.getByLabelText('Categoria');
    expect(codeInput).toHaveValue('002');

    await user.selectOptions(categorySelect, 'esfiha_doce');
    expect(codeInput).toHaveValue('100');

    await user.selectOptions(categorySelect, 'bebida');
    expect(codeInput).toHaveValue('200');
    unmount();

    render(
      <ProductFormModal
        open
        editingProduct={PRODUCTS[0]}
        products={PRODUCTS}
        ingredients={[]}
        onSave={vi.fn(async () => null)}
        onCreateIngredient={vi.fn(async () => ({}))}
        onClose={vi.fn()}
      />,
    );

    const editCodeInput = screen.getByLabelText('Código');
    const editCategorySelect = screen.getByLabelText('Categoria');
    expect(editCodeInput).toHaveValue('1');

    await user.selectOptions(editCategorySelect, 'esfiha_doce');
    expect(editCodeInput).toHaveValue('100');

    await user.selectOptions(editCategorySelect, 'esfiha_salgada');
    expect(editCodeInput).toHaveValue('1');
  });
});
