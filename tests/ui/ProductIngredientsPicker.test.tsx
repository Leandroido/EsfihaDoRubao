import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ProductIngredientsPicker } from '@/src/components/ProductIngredientsPicker';

describe('ProductIngredientsPicker', () => {
  it('permite cadastrar um novo ingrediente inline com Enter sem submeter o formulário pai', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onOuterSubmit = vi.fn((e) => e.preventDefault());
    const onCreateIngredient = vi.fn().mockResolvedValue({ id: 'ing-99' });

    render(
      <form onSubmit={onOuterSubmit}>
        <ProductIngredientsPicker
          availableIngredients={[]}
          selected={[]}
          onChange={onChange}
          onCreateIngredient={onCreateIngredient}
        />
        <button type="submit">Salvar produto</button>
      </form>,
    );

    await user.click(screen.getByRole('button', { name: /Novo ingrediente/i }));
    await user.type(screen.getByLabelText(/Nome do novo ingrediente/i), 'Catupiry');
    await user.type(screen.getByLabelText(/Preço de custo do novo ingrediente/i), '2,50');
    await user.clear(screen.getByLabelText(/Quantidade usada no item/i));
    await user.type(screen.getByLabelText(/Quantidade usada no item/i), '2{Enter}');

    expect(onOuterSubmit).not.toHaveBeenCalled();
    expect(onCreateIngredient).toHaveBeenCalledWith({
      name: 'Catupiry',
      unit: 'un',
      costCents: 250,
      active: true,
    });
    expect(onChange).toHaveBeenCalledWith([
      {
        ingredientId: 'ing-99',
        ingredientName: 'Catupiry',
        unit: 'un',
        quantity: 2,
        unitCostCents: 250,
        totalCostCents: 500,
      },
    ]);
  });
});
