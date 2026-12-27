import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CatalogExpensesTab } from '@/src/components/CatalogExpensesTab';
import type { ExpenseType } from '@/src/types/expense';

const sampleExpenses: ExpenseType[] = [
  {
    id: 'exp-1',
    name: 'Motoboy',
    role: 'motoboy',
    defaultAmountCents: 8000,
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-20T12:00:00Z',
    updatedAt: '2026-12-20T12:00:00Z',
  },
  {
    id: 'exp-2',
    name: 'Atendente',
    role: 'atendente',
    defaultAmountCents: 0,
    active: false,
    ownerId: 'u1',
    createdAt: '2026-12-20T12:00:00Z',
    updatedAt: '2026-12-20T12:00:00Z',
  },
];

describe('CatalogExpensesTab', () => {
  it('exibe estado vazio com exemplos quando não há gastos cadastrados', () => {
    render(
      <CatalogExpensesTab
        expenseTypes={[]}
        loading={false}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onToggleActive={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText(/Exemplo: Motoboy, Atendente, Ajudante/i)).toBeInTheDocument();
  });

  it('aciona criação, edição, ativação e exclusão com confirmação', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    const onEdit = vi.fn();
    const onToggleActive = vi.fn();
    const onDelete = vi.fn();

    render(
      <CatalogExpensesTab
        expenseTypes={sampleExpenses}
        loading={false}
        onCreate={onCreate}
        onEdit={onEdit}
        onToggleActive={onToggleActive}
        onDelete={onDelete}
      />,
    );

    expect(screen.getAllByText('Motoboy').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/80,00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Novo gasto/i }));
    expect(onCreate).toHaveBeenCalledTimes(1);

    await user.click(screen.getAllByRole('button', { name: /Editar/i })[0]);
    expect(onEdit).toHaveBeenCalledWith(sampleExpenses[0]);

    await user.click(screen.getByRole('button', { name: 'Desativar' }));
    expect(onToggleActive).toHaveBeenCalledWith('exp-1', false);

    await user.click(screen.getByRole('button', { name: 'Excluir gasto Motoboy' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Excluir gasto' }));
    expect(onDelete).toHaveBeenCalledWith('exp-1');
  });
});
