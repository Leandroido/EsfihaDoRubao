import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IngredientFormModal } from '@/src/components/IngredientFormModal';
import type { Ingredient } from '@/src/types/catalog';

const SAMPLE_INGREDIENTS: Ingredient[] = [
  { id: 'i1', name: 'Farinha', unit: 'kg', costCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'i2', name: 'Óleo', unit: 'un', costCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('IngredientFormModal', () => {
  it('permite cadastrar ingrediente composto com rendimento e cálculo automático do custo unitário', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(null);
    const onClose = vi.fn();

    render(
      <IngredientFormModal
        open={true}
        editingIngredient={null}
        ingredients={SAMPLE_INGREDIENTS}
        onSave={onSave}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Ingrediente composto' }));
    await user.type(screen.getByPlaceholderText(/Massa de esfiha/i), 'Massa Base');
    await user.clear(screen.getByLabelText(/Rendimento do ingrediente composto/i));
    await user.type(screen.getByLabelText(/Rendimento do ingrediente composto/i), '10');

    await user.selectOptions(screen.getByLabelText(/Escolher insumo componente/i), 'i1');
    await user.clear(screen.getByLabelText(/Quantidade do insumo componente/i));
    await user.type(screen.getByLabelText(/Quantidade do insumo componente/i), '2');
    await user.click(screen.getByRole('button', { name: /Incluir/i }));

    await user.selectOptions(screen.getByLabelText(/Escolher insumo componente/i), 'i2');
    await user.clear(screen.getByLabelText(/Quantidade do insumo componente/i));
    await user.type(screen.getByLabelText(/Quantidade do insumo componente/i), '1');
    await user.click(screen.getByRole('button', { name: /Incluir/i }));

    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Massa Base',
        isComposite: true,
        yieldQuantity: 10,
        costCents: 200,
        components: expect.arrayContaining([
          expect.objectContaining({ ingredientId: 'i1', quantity: 2, totalCostCents: 1200 }),
          expect.objectContaining({ ingredientId: 'i2', quantity: 1, totalCostCents: 800 }),
        ]),
      }),
      undefined,
    );
    expect(onClose).toHaveBeenCalled();
  });
});
