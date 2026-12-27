import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DailyExpensesModal } from '@/src/components/DailyExpensesModal';
import type { DailyExpense, ExpenseType } from '@/src/types/expense';

const expenseTypes: ExpenseType[] = [
  {
    id: 't1',
    name: 'Motoboy',
    role: 'motoboy',
    defaultAmountCents: 8000,
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-20T10:00:00Z',
    updatedAt: '2026-12-20T10:00:00Z',
  },
  {
    id: 't2',
    name: 'Ajudante',
    role: 'ajudante',
    defaultAmountCents: 0,
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-20T10:00:00Z',
    updatedAt: '2026-12-20T10:00:00Z',
  },
];

const existingEntries: DailyExpense[] = [
  {
    id: 'd1',
    operationDate: '2026-12-20',
    expenseTypeId: 't1',
    expenseName: 'Motoboy',
    expenseRole: 'motoboy',
    amountCents: 8000,
    notes: 'Sábado',
    ownerId: 'u1',
    createdAt: '2026-12-20T18:00:00Z',
    updatedAt: '2026-12-20T18:00:00Z',
  },
];

describe('DailyExpensesModal', () => {
  it('preenche valor padrão ao selecionar gasto, lança e remove item', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn().mockResolvedValue(null);
    const onRemove = vi.fn();

    render(
      <DailyExpensesModal
        open
        dateIso="2026-12-20"
        expenseTypes={expenseTypes}
        expenses={existingEntries}
        loading={false}
        error={null}
        profitSummary={{
          grossProfitCents: 30000,
          totalExpensesCents: 8000,
          netProfitCents: 22000,
          hasCostData: true,
          totalItemsQty: 10,
          itemsWithCostQty: 10,
        }}
        onAdd={onAdd}
        onEdit={vi.fn().mockResolvedValue(null)}
        onRemove={onRemove}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/300,00/)).toBeInTheDocument();
    expect(screen.getByText(/220,00/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Selecionar gasto'), 't1');
    const amountInput = screen.getByLabelText('Valor do gasto') as HTMLInputElement;
    expect(amountInput.value).toBe('80,00');

    await user.clear(amountInput);
    await user.type(amountInput, '95,00');
    await user.click(screen.getByRole('button', { name: 'Lançar' }));

    expect(onAdd).toHaveBeenCalledWith({
      operationDate: '2026-12-20',
      expenseTypeId: 't1',
      expenseName: 'Motoboy',
      expenseRole: 'motoboy',
      amountCents: 9500,
      notes: '',
    });

    await user.click(screen.getByRole('button', { name: 'Remover lançamento Motoboy' }));
    expect(onRemove).toHaveBeenCalledWith('d1');
  });

  it('mostra aviso quando não há custos de ingredientes cadastrados', () => {
    render(
      <DailyExpensesModal
        open
        dateIso="2026-12-20"
        expenseTypes={expenseTypes}
        expenses={[]}
        loading={false}
        error={null}
        profitSummary={{
          grossProfitCents: 0,
          totalExpensesCents: 0,
          netProfitCents: 0,
          hasCostData: false,
          totalItemsQty: 5,
          itemsWithCostQty: 0,
        }}
        onAdd={vi.fn().mockResolvedValue(null)}
        onEdit={vi.fn().mockResolvedValue(null)}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/Cadastre os custos dos ingredientes nos produtos/i)).toBeInTheDocument();
  });
});
