import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CatalogIngredientsTab } from '@/src/components/CatalogIngredientsTab';
import { CatalogPurchaseNotesTab } from '@/src/components/CatalogPurchaseNotesTab';
import { IngredientPriceHistoryModal } from '@/src/components/IngredientPriceHistoryModal';
import type { Ingredient } from '@/src/types/catalog';

const INGREDIENTS: Ingredient[] = [
  { id: 'i1', name: 'Queijo', unit: 'kg', costCents: 4000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('Notas de compra e histórico de preços', () => {
  it('atualiza ingrediente existente e cadastra novo ingrediente em uma única nota de compra', async () => {
    const user = userEvent.setup();
    const onSaveNote = vi.fn().mockResolvedValue(null);

    render(
      <CatalogPurchaseNotesTab
        ingredients={INGREDIENTS}
        notes={[]}
        loadingNotes={false}
        notesError={null}
        onSaveNote={onSaveNote}
      />,
    );

    await user.type(screen.getByPlaceholderText(/Atacadão/i), 'Laticínio Sul');
    await user.selectOptions(screen.getByLabelText(/Selecionar ingrediente para nota/i), 'i1');
    await user.clear(screen.getByLabelText(/Novo preço unitário na nota/i));
    await user.type(screen.getByLabelText(/Novo preço unitário na nota/i), '45,00');
    await user.click(screen.getByRole('button', { name: /^Incluir$/i }));

    await user.click(screen.getByRole('button', { name: /Novo ingrediente/i }));
    await user.type(screen.getByLabelText(/Nome do novo ingrediente na nota/i), 'Requeijão');
    await user.type(screen.getByLabelText(/Preço do novo ingrediente na nota/i), '28,50{Enter}');

    await user.click(screen.getByRole('button', { name: /Salvar nota e atualizar preços/i }));

    expect(onSaveNote).toHaveBeenCalledWith(
      expect.objectContaining({
        supplier: 'Laticínio Sul',
        items: [
          expect.objectContaining({ ingredientId: 'i1', previousCostCents: 4000, newCostCents: 4500, isNew: false }),
          expect.objectContaining({ ingredientName: 'Requeijão', previousCostCents: null, newCostCents: 2850, isNew: true }),
        ],
      }),
    );
  });

  it('aciona botão de histórico na aba de ingredientes e exibe entradas no modal', async () => {
    const user = userEvent.setup();
    const onViewHistory = vi.fn();

    render(
      <CatalogIngredientsTab
        ingredients={INGREDIENTS}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onToggleActive={vi.fn()}
        onViewHistory={onViewHistory}
        onOpenPurchaseNote={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Histórico/i }));
    expect(onViewHistory).toHaveBeenCalledWith(INGREDIENTS[0]);

    render(
      <IngredientPriceHistoryModal
        ingredient={INGREDIENTS[0]}
        entries={[
          {
            id: 'h1', ingredientId: 'i1', ingredientName: 'Queijo', unit: 'kg',
            previousCostCents: 4000, newCostCents: 4500, source: 'nota_compra',
            noteId: 'n1', supplier: 'Laticínio Sul', noteDate: '2026-12-21', ownerId: 'u1', createdAt: '',
          },
        ]}
        loading={false}
        error={null}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/21\/12\/2026 · Nota de compra/i)).toBeInTheDocument();
    expect(screen.getByText(/Laticínio Sul/i)).toBeInTheDocument();
  });
});
